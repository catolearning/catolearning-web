import 'server-only';
import Razorpay from 'razorpay';
import { validatePaymentVerification, validateWebhookSignature } from 'razorpay/dist/utils/razorpay-utils';
import { ApiError } from '@/api/errors';
import type { PaymentMethod } from '@/features/enrollments/types';
import { prisma } from './db';

function config() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new ApiError(503, 'Payments are not configured');
  return { keyId, keySecret };
}

export async function createOrder(amountRupees: number, receipt: string) {
  const { keyId, keySecret } = config();
  const order = await new Razorpay({ key_id: keyId, key_secret: keySecret }).orders.create({
    amount: Math.round(amountRupees * 100),
    currency: 'INR',
    receipt,
  });
  return { orderId: order.id, amount: Number(order.amount), currency: 'INR' as const, keyId };
}

export const isValidPaymentSignature = (orderId: string, paymentId: string, signature: string) =>
  validatePaymentVerification({ order_id: orderId, payment_id: paymentId }, signature, config().keySecret);

export function isValidWebhookSignature(rawBody: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new ApiError(503, 'Payment webhook is not configured');
  return Boolean(signature) && validateWebhookSignature(rawBody, signature!, secret);
}

const toMethod = (method: string | undefined): PaymentMethod => (method === 'upi' || method === 'netbanking' ? method : 'card');

// Marks the order's payment paid and enrolls the student. Runs from both the
// checkout callback and the webhook, whichever arrives first — idempotent.
export async function fulfilOrder(orderId: string, paymentId: string, method?: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!payment?.studentId || !payment.courseId) throw new ApiError(404, 'Order not found');
    if (payment.status !== 'paid') {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'paid', razorpayPaymentId: paymentId, ...(method ? { method: toMethod(method) } : {}) },
      });
    }
    return tx.enrollment.upsert({
      where: { studentId_courseId: { studentId: payment.studentId, courseId: payment.courseId } },
      create: { studentId: payment.studentId, courseId: payment.courseId },
      update: {},
    });
  });
}

export async function failOrder(orderId: string) {
  await prisma.payment.updateMany({ where: { razorpayOrderId: orderId, status: 'pending' }, data: { status: 'failed' } });
}
