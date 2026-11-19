import { z } from 'zod';
import { PAYMENT_METHODS } from '@/features/enrollments/types';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { readAttribution } from '@/server/attribution';
import { oneProduct, pricedProduct, productFields } from '@/server/checkoutItem';
import { priceWithCoupon } from '@/server/coupons';
import { createOrder } from '@/server/razorpay';

const body = z
  .object({ ...productFields, method: z.enum(PAYMENT_METHODS), couponCode: z.string().max(40).optional() })
  .refine(oneProduct, { message: 'Buy a course, a bundle or a series' });

// Razorpay notes name what was bought, for its dashboard.
const NOTE = { course: 'course', bundle: 'bundle', 'test series': 'test_series', 'live test series': 'live_series', 'study material': 'study_material' } as const;

// Step 1 of checkout: price the course, bundle or test series here (never trust
// the client) and open a Razorpay order backed by a pending payment. The browser
// completes payment in Razorpay's widget, then calls /me/checkout/verify.
export const POST = route(
  async (req, { caller }) => {
    const { method, couponCode, ...product } = await parseBody(req, body);
    const studentId = caller!.id;
    const student = await prisma.user.findUniqueOrThrow({ where: { id: studentId } });
    const { item, title, grants } = await pricedProduct(product, studentId, true);

    const { amount, listPrice, coupon } = await priceWithCoupon(item, couponCode, studentId);
    const order = await createOrder(amount, `${studentId}:${item.id}`.slice(0, 40), {
      student_email: student.email,
      student_name: student.name ?? '',
      [`${NOTE[item.kind]}_title`]: title,
      [`${NOTE[item.kind]}_id`]: item.id,
      ...(coupon && { coupon: coupon.code }),
    });
    // Reuse an abandoned checkout's pending row for the same thing instead of piling up new ones.
    const { bundleCourseIds, ...bought } = grants;
    const abandoned = await prisma.payment.findFirst({ where: { studentId, status: 'pending', razorpayOrderId: { not: null }, ...bought } });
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
      ...(bundleCourseIds && { bundleCourseIds }),
    };
    if (abandoned) await prisma.payment.update({ where: { id: abandoned.id }, data });
    else await prisma.payment.create({ data: { ...data, ...bought, studentId, status: 'pending' } });

    // Prefilled in Razorpay's popup, so the payer's details match their account.
    return { ...order, courseTitle: title, prefill: { name: student.name ?? '', email: student.email } };
  },
  { roles: ['student'] }
);
