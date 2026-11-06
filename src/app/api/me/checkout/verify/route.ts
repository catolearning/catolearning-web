import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { completeOrder, isValidPaymentSignature } from '@/server/razorpay';
import { enrollmentInclude, toEnrollment } from '@/server/serializers';

// Step 2: Razorpay's success handler posts its signed result here.
export const POST = route(
  async (req, { caller }) => {
    const body = await parseBody(req, z.object({ orderId: z.string(), paymentId: z.string(), signature: z.string() }));
    if (!isValidPaymentSignature(body.orderId, body.paymentId, body.signature)) throw new ApiError(400, 'Payment verification failed');
    const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: body.orderId } });
    if (payment?.studentId !== caller!.id) throw new ApiError(404, 'Order not found');
    const enrollment = await completeOrder(body.orderId, body.paymentId);
    return toEnrollment(await prisma.enrollment.findUniqueOrThrow({ where: { id: enrollment.id }, include: enrollmentInclude }));
  },
  { roles: ['student'] }
);
