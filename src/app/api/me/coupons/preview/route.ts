import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { priceWithCoupon } from '@/server/coupons';

// Shows the course and checkout pages what a coupon does to the price. Same
// function as checkout, so the price matches. Public so visitors can check a
// code before signing in; the student's own rules apply once they're signed in.
// It only reveals what a shared code is for, and personal coupons read as invalid.
export const POST = route(
  async (req, { caller }) => {
    const { courseId, code } = await parseBody(req, z.object({ courseId: z.string(), code: z.string().trim().min(1).max(40) }));
    const course = await prisma.course.findUnique({ where: { id: courseId, isPublished: true } });
    if (!course) throw new ApiError(404, 'course not found');
    const { listPrice, amount, coupon } = await priceWithCoupon(course, code, caller?.id ?? null);
    return { code: coupon!.code, listPrice, amount, saved: Math.round((listPrice - amount) * 100) / 100 };
  },
  { public: true }
);
