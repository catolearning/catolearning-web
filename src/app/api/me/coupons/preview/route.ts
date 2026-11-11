import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { priceBundle } from '@/server/bundles';
import { courseItem, priceWithCoupon, type PricedItem } from '@/server/coupons';

// Shows the course, bundle and checkout pages what a coupon does to the price.
// Same function as checkout, so the price matches. Public so visitors can check a
// code before signing in; the student's own rules apply once they're signed in.
// It only reveals what a shared code is for, and personal coupons read as invalid.
export const POST = route(
  async (req, { caller }) => {
    const { courseId, bundleId, code } = await parseBody(
      req,
      z
        .object({ courseId: z.string().optional(), bundleId: z.string().optional(), code: z.string().trim().min(1).max(40) })
        .refine((b) => Boolean(b.courseId) !== Boolean(b.bundleId), { message: 'Check a course or a bundle' })
    );
    let item: PricedItem;
    if (bundleId) {
      const bundle = await prisma.bundle.findUnique({ where: { id: bundleId, isPublished: true } });
      if (!bundle) throw new ApiError(404, 'Bundle not found');
      item = { kind: 'bundle', id: bundle.id, listPrice: (await priceBundle(bundle, caller?.id ?? null)).price };
    } else {
      const course = await prisma.course.findUnique({ where: { id: courseId, isPublished: true } });
      if (!course) throw new ApiError(404, 'course not found');
      item = courseItem(course);
    }
    const { listPrice, amount, coupon } = await priceWithCoupon(item, code, caller?.id ?? null);
    return { code: coupon!.code, listPrice, amount, saved: Math.round((listPrice - amount) * 100) / 100 };
  },
  { public: true }
);
