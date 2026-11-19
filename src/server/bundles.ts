import 'server-only';
import { ApiError } from '@/api/errors';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import { Prisma, type Bundle } from '@/generated/prisma/client';
import { idList, prisma } from './db';
import { activeEnrollment } from './validity';

// Bundles sell several courses at one price. A bundle payment keeps the
// courses it grants (Payment.bundleCourseIds), so access follows payments the
// same way as for single courses (access.ts, razorpay.ts).

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The courses a payment gives access to: its course, or its bundle's courses at the time of purchase. */
export const coursesGrantedBy = (payment: { courseId: string | null; bundleCourseIds?: Prisma.JsonValue | null }) =>
  payment.courseId ? [payment.courseId] : idList(payment.bundleCourseIds ?? []);

/** Whether a payment is for something: courses (above), a (live) test series or a study material. */
export const paymentGrantsSomething = (payment: {
  courseId: string | null;
  bundleCourseIds?: Prisma.JsonValue | null;
  testSeriesId?: string | null;
  liveSeriesId?: string | null;
  studyMaterialId?: string | null;
}) => Boolean(payment.testSeriesId || payment.liveSeriesId || payment.studyMaterialId || coursesGrantedBy(payment).length);

export async function bundleCourses(bundle: Pick<Bundle, 'courseIds'>) {
  const ids = idList(bundle.courseIds);
  const rows = await prisma.course.findMany({ where: { id: { in: ids } } });
  return ids.map((id) => rows.find((c) => c.id === id)).filter((c) => c != null);
}

// What a student pays. Owning some of the courses already takes their share
// off: the bundle price times the part of the separate prices still to buy,
// rounded to the rupee. Owning them all leaves nothing to buy.
export function bundlePricing(price: number, courses: { id: string; coursePrice: number; discount: number }[], owned: Set<string>) {
  const separatePrice = round2(courses.reduce((sum, c) => sum + discountedPrice(c), 0));
  const stillToBuy = round2(courses.filter((c) => !owned.has(c.id)).reduce((sum, c) => sum + discountedPrice(c), 0));
  const ownedCourseIds = courses.filter((c) => owned.has(c.id)).map((c) => c.id);
  const myPrice = !ownedCourseIds.length ? price : separatePrice > 0 ? Math.round((price * stillToBuy) / separatePrice) : 0;
  return { separatePrice, ownedCourseIds, price: myPrice };
}

export const ownedCourses = async (studentId: string | null) =>
  new Set(studentId ? (await prisma.enrollment.findMany({ where: { studentId, ...activeEnrollment() }, select: { courseId: true } })).map((e) => e.courseId) : []);

export async function priceBundle(bundle: Pick<Bundle, 'id' | 'price' | 'courseIds'>, studentId: string | null) {
  const courses = await bundleCourses(bundle);
  return { courses, ...bundlePricing(bundle.price, courses, await ownedCourses(studentId)) };
}

/** The bundle a student can buy now, priced for them; 4xx with the reason otherwise. */
export async function buyableBundle(bundleId: string, studentId: string) {
  const bundle = await prisma.bundle.findUnique({ where: { id: bundleId, isPublished: true } });
  if (!bundle) throw new ApiError(404, 'Bundle not found');
  const priced = await priceBundle(bundle, studentId);
  if (priced.courses.length !== idList(bundle.courseIds).length || priced.courses.some((c) => !c.isPublished)) {
    throw new ApiError(409, "This bundle isn't available right now");
  }
  if (priced.ownedCourseIds.length === priced.courses.length) throw new ApiError(409, 'You already have every course in this bundle');
  return { bundle, ...priced };
}

/** An admin's payment record: the course, or the bundle with the courses it grants today. Empty when neither changes. */
export async function paymentProduct(input: { courseId?: string; bundleId?: string; testSeriesId?: string; liveSeriesId?: string; studyMaterialId?: string }) {
  const none = { courseId: null, bundleId: null, bundleCourseIds: Prisma.DbNull, testSeriesId: null, liveSeriesId: null, studyMaterialId: null };
  if (input.bundleId) {
    const bundle = await prisma.bundle.findUnique({ where: { id: input.bundleId } });
    if (!bundle) throw new ApiError(400, 'That bundle no longer exists');
    return { ...none, bundleId: bundle.id, bundleCourseIds: idList(bundle.courseIds) };
  }
  if (input.testSeriesId) {
    if (!(await prisma.testSeries.findUnique({ where: { id: input.testSeriesId }, select: { id: true } }))) throw new ApiError(400, 'That test series no longer exists');
    return { ...none, testSeriesId: input.testSeriesId };
  }
  if (input.liveSeriesId) {
    if (!(await prisma.liveSeries.findUnique({ where: { id: input.liveSeriesId }, select: { id: true } }))) throw new ApiError(400, 'That live test series no longer exists');
    return { ...none, liveSeriesId: input.liveSeriesId };
  }
  if (input.studyMaterialId) {
    if (!(await prisma.studyMaterial.findUnique({ where: { id: input.studyMaterialId }, select: { id: true } }))) throw new ApiError(400, 'That study material no longer exists');
    return { ...none, studyMaterialId: input.studyMaterialId };
  }
  if (input.courseId) return { ...none, courseId: input.courseId };
  return {};
}
