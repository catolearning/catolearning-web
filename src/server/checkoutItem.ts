import 'server-only';
import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { seriesPrice } from '@/features/tests/lib/series';
import { buyableBundle, priceBundle } from './bundles';
import { courseItem, type PricedItem } from './coupons';
import { prisma } from './db';
import { activeEnrollment } from './validity';
import { ownedLiveSeriesIds, ownedSeriesIds } from './mockTestAccess';
import { ownedMaterialIds } from './studyMaterials';
import { materialPrice } from '@/features/materials/lib/materials';

// What can be bought: a course, a bundle, a test series, a live test series or a study material. Checkout and
// the coupon preview read the same body and price it the same way (server prices only).

export const productFields = {
  courseId: z.string().optional(),
  bundleId: z.string().optional(),
  testSeriesId: z.string().optional(),
  liveSeriesId: z.string().optional(),
  studyMaterialId: z.string().optional(),
};
export type ProductInput = { courseId?: string; bundleId?: string; testSeriesId?: string; liveSeriesId?: string; studyMaterialId?: string };
export const oneProduct = (b: ProductInput) => [b.courseId, b.bundleId, b.testSeriesId, b.liveSeriesId, b.studyMaterialId].filter(Boolean).length === 1;

/** The payment columns saying what was bought. */
export type Grants = { courseId: string | null; bundleId: string | null; testSeriesId: string | null; liveSeriesId: string | null; studyMaterialId: string | null; bundleCourseIds?: string[] };
const NONE: Grants = { courseId: null, bundleId: null, testSeriesId: null, liveSeriesId: null, studyMaterialId: null };

/**
 * Prices a product. With a student and `forCheckout`, also refuses what they can't buy
 * (already owned). Without a student it's a visitor checking a coupon.
 */
export async function pricedProduct(input: ProductInput, studentId: string | null, forCheckout = false): Promise<{ item: PricedItem; title: string; grants: Grants }> {
  if (input.bundleId) {
    if (forCheckout && studentId) {
      // Courses the student already has lower the price (priceBundle).
      const { bundle, courses, price } = await buyableBundle(input.bundleId, studentId);
      return { item: { kind: 'bundle', id: bundle.id, listPrice: price }, title: bundle.title, grants: { ...NONE, bundleId: bundle.id, bundleCourseIds: courses.map((c) => c.id) } };
    }
    const bundle = await prisma.bundle.findUnique({ where: { id: input.bundleId, isPublished: true } });
    if (!bundle) throw new ApiError(404, 'Bundle not found');
    return { item: { kind: 'bundle', id: bundle.id, listPrice: (await priceBundle(bundle, studentId)).price }, title: bundle.title, grants: { ...NONE, bundleId: bundle.id } };
  }

  if (input.testSeriesId) {
    const series = await prisma.testSeries.findUnique({ where: { id: input.testSeriesId, isPublished: true } });
    if (!series) throw new ApiError(404, 'Test series not found');
    if (forCheckout && studentId && (await ownedSeriesIds(studentId, [series])).size) throw new ApiError(409, 'You already have this test series');
    return { item: { kind: 'test series', id: series.id, listPrice: seriesPrice(series) }, title: series.title, grants: { ...NONE, testSeriesId: series.id } };
  }

  if (input.liveSeriesId) {
    const series = await prisma.liveSeries.findUnique({ where: { id: input.liveSeriesId, isPublished: true } });
    if (!series) throw new ApiError(404, 'Live test series not found');
    if (series.price === 0) throw new ApiError(400, 'This live test series is free: just join its live tests');
    if (forCheckout && studentId && (await ownedLiveSeriesIds(studentId, [series])).size) throw new ApiError(409, 'You already have this live test series');
    return { item: { kind: 'live test series', id: series.id, listPrice: seriesPrice(series) }, title: series.title, grants: { ...NONE, liveSeriesId: series.id } };
  }

  if (input.studyMaterialId) {
    const material = await prisma.studyMaterial.findUnique({ where: { id: input.studyMaterialId, isPublished: true } });
    if (!material) throw new ApiError(404, 'Study material not found');
    if (forCheckout && studentId && (await ownedMaterialIds(studentId, [material])).size) throw new ApiError(409, 'You already have this study material');
    return { item: { kind: 'study material', id: material.id, listPrice: materialPrice(material) }, title: material.title, grants: { ...NONE, studyMaterialId: material.id } };
  }

  const course = await prisma.course.findUnique({ where: { id: input.courseId, isPublished: true } });
  if (!course) throw new ApiError(404, 'course not found');
  if (forCheckout && studentId && (await prisma.enrollment.findFirst({ where: { studentId, courseId: course.id, ...activeEnrollment() } }))) {
    throw new ApiError(409, 'Already enrolled');
  }
  return { item: courseItem(course), title: course.courseTitle, grants: { ...NONE, courseId: course.id } };
}
