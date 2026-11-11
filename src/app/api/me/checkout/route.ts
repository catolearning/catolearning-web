import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { PAYMENT_METHODS } from '@/features/enrollments/types';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { readAttribution } from '@/server/attribution';
import { priceWithCoupon } from '@/server/coupons';
import { createOrder } from '@/server/razorpay';

// Step 1 of checkout: price the course here (never trust the client) and
// open a Razorpay order backed by a pending payment. The browser completes
// payment in Razorpay's widget, then calls /me/checkout/verify.
export const POST = route(
  async (req, { caller }) => {
    const { courseId, method, couponCode } = await parseBody(
      req,
      z.object({ courseId: z.string(), method: z.enum(PAYMENT_METHODS), couponCode: z.string().max(40).optional() })
    );
    const studentId = caller!.id;
    const course = await prisma.course.findUnique({ where: { id: courseId, isPublished: true } });
    if (!course) throw new ApiError(404, 'course not found');
    if (await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } })) {
      throw new ApiError(409, 'Already enrolled');
    }

    const student = await prisma.user.findUniqueOrThrow({ where: { id: studentId } });
    const { amount, listPrice, coupon } = await priceWithCoupon(course, couponCode, studentId);
    const order = await createOrder(amount, `${studentId}:${courseId}`.slice(0, 40), {
      student_email: student.email,
      student_name: student.name ?? '',
      course_title: course.courseTitle,
      course_id: course.id,
      ...(coupon && { coupon: coupon.code }),
    });
    // Reuse an abandoned checkout's pending row instead of piling up new ones.
    const abandoned = await prisma.payment.findFirst({ where: { studentId, courseId, status: 'pending', razorpayOrderId: { not: null } } });
    const source = (await readAttribution()) ?? undefined;
    const data = { amount, listPrice, couponId: coupon?.id ?? null, couponCode: coupon?.code ?? null, source, method, razorpayOrderId: order.orderId, createdAt: new Date() };
    if (abandoned) await prisma.payment.update({ where: { id: abandoned.id }, data });
    else await prisma.payment.create({ data: { ...data, studentId, courseId, status: 'pending' } });

    // Prefilled in Razorpay's popup, so the payer's details match their account.
    return { ...order, courseTitle: course.courseTitle, prefill: { name: student.name ?? '', email: student.email } };
  },
  { roles: ['student'] }
);
