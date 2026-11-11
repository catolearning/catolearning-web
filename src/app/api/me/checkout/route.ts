import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { PAYMENT_METHODS } from '@/features/enrollments/types';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { readAttribution } from '@/server/attribution';
import { buyableBundle } from '@/server/bundles';
import { courseItem, priceWithCoupon } from '@/server/coupons';
import { createOrder } from '@/server/razorpay';

const body = z
  .object({
    courseId: z.string().optional(),
    bundleId: z.string().optional(),
    method: z.enum(PAYMENT_METHODS),
    couponCode: z.string().max(40).optional(),
  })
  .refine((b) => Boolean(b.courseId) !== Boolean(b.bundleId), { message: 'Buy a course or a bundle' });

// Step 1 of checkout: price the course or bundle here (never trust the client)
// and open a Razorpay order backed by a pending payment. The browser completes
// payment in Razorpay's widget, then calls /me/checkout/verify.
export const POST = route(
  async (req, { caller }) => {
    const { courseId, bundleId, method, couponCode } = await parseBody(req, body);
    const studentId = caller!.id;
    const student = await prisma.user.findUniqueOrThrow({ where: { id: studentId } });

    let item;
    let title: string;
    let grants: { courseId: string | null; bundleId: string | null; bundleCourseIds?: string[] };
    if (bundleId) {
      // Courses the student already has lower the price (priceBundle).
      const { bundle, courses, price } = await buyableBundle(bundleId, studentId);
      item = { kind: 'bundle' as const, id: bundle.id, listPrice: price };
      title = bundle.title;
      grants = { courseId: null, bundleId: bundle.id, bundleCourseIds: courses.map((c) => c.id) };
    } else {
      const course = await prisma.course.findUnique({ where: { id: courseId, isPublished: true } });
      if (!course) throw new ApiError(404, 'course not found');
      if (await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId: course.id } } })) {
        throw new ApiError(409, 'Already enrolled');
      }
      item = courseItem(course);
      title = course.courseTitle;
      grants = { courseId: course.id, bundleId: null };
    }

    const { amount, listPrice, coupon } = await priceWithCoupon(item, couponCode, studentId);
    const order = await createOrder(amount, `${studentId}:${item.id}`.slice(0, 40), {
      student_email: student.email,
      student_name: student.name ?? '',
      [item.kind === 'bundle' ? 'bundle_title' : 'course_title']: title,
      [item.kind === 'bundle' ? 'bundle_id' : 'course_id']: item.id,
      ...(coupon && { coupon: coupon.code }),
    });
    // Reuse an abandoned checkout's pending row instead of piling up new ones.
    const abandoned = await prisma.payment.findFirst({
      where: { studentId, status: 'pending', razorpayOrderId: { not: null }, ...(grants.bundleId ? { bundleId: grants.bundleId } : { courseId: grants.courseId }) },
    });
    const source = (await readAttribution()) ?? undefined;
    const data = {
      amount,
      listPrice,
      couponId: coupon?.id ?? null,
      couponCode: coupon?.code ?? null,
      source,
      method,
      razorpayOrderId: order.orderId,
      createdAt: new Date(),
      ...(grants.bundleCourseIds && { bundleCourseIds: grants.bundleCourseIds }),
    };
    if (abandoned) await prisma.payment.update({ where: { id: abandoned.id }, data });
    else await prisma.payment.create({ data: { ...data, studentId, courseId: grants.courseId, bundleId: grants.bundleId, status: 'pending' } });

    // Prefilled in Razorpay's popup, so the payer's details match their account.
    return { ...order, courseTitle: title, prefill: { name: student.name ?? '', email: student.email } };
  },
  { roles: ['student'] }
);
