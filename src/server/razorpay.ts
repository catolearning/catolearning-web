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

const client = () => {
  const { keyId, keySecret } = config();
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

export async function createOrder(amountRupees: number, receipt: string) {
  const { keyId } = config();
  const order = await client().orders.create({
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

// A valid signature only proves the payment was *authorized* (the money is
// on hold). If the account's payment capture is set to manual, Razorpay never
// takes it and returns it after a few days, so we capture it here ourselves
// and only treat a payment as done once Razorpay says it's captured.
async function ensureCaptured(orderId: string, paymentId: string) {
  const razorpay = client();
  let payment = await razorpay.payments.fetch(paymentId);
  if (payment.order_id !== orderId) throw new ApiError(400, 'Payment does not belong to this order');
  if (payment.status === 'authorized') {
    // If Razorpay auto-captured it in the meantime, the capture call fails; the refetch then shows it captured.
    payment = await razorpay.payments.capture(paymentId, payment.amount, payment.currency).catch(() => razorpay.payments.fetch(paymentId));
  }
  if (payment.status !== 'captured') throw new ApiError(402, 'The payment was not completed');
  return payment.method;
}

// Confirms the money was taken, then marks the payment paid and enrolls the
// student. Runs from both the checkout callback and the webhook, whichever
// arrives first, so it's idempotent. Orders not in our database (another app
// on the same Razorpay account) are rejected before anything is captured.
export async function completeOrder(orderId: string, paymentId: string) {
  const existing = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!existing?.studentId || !existing.courseId) throw new ApiError(404, 'Order not found');
  if (existing.status === 'refunded') throw new ApiError(409, 'This payment was refunded');
  const method = existing.status === 'paid' ? undefined : await ensureCaptured(orderId, paymentId);
  return fulfilOrder(orderId, paymentId, method);
}

async function fulfilOrder(orderId: string, paymentId: string, method?: string) {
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
