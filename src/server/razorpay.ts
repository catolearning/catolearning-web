import 'server-only';
import Razorpay from 'razorpay';
import type { Payments } from 'razorpay/dist/types/payments';
import { validatePaymentVerification, validateWebhookSignature } from 'razorpay/dist/utils/razorpay-utils';
import { ApiError } from '@/api/errors';
import type { PaymentMethod } from '@/features/enrollments/types';
import { prisma } from './db';
import { coursesGrantedBy, paymentGrantsSomething } from './bundles';
import { syncReferralReward } from './coupons';
import { grantCourses } from './validity';
import { notifyEnrollment, sendReceipt } from './messaging';
import { adoptPayerPhone } from './phones';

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

// `notes` show on the payment in the Razorpay dashboard and settlement
// reports, so a payment can be traced to a student and course there.
export async function createOrder(amountRupees: number, receipt: string, notes: Record<string, string>) {
  const { keyId } = config();
  const order = await client()
    .orders.create({
      amount: Math.round(amountRupees * 100),
      currency: 'INR',
      receipt,
      // Razorpay caps each note at 256 characters.
      notes: Object.fromEntries(Object.entries(notes).map(([key, value]) => [key, value.slice(0, 256)])),
    })
    .catch((error: unknown) => {
      // Razorpay rejects with a plain object ({ statusCode, error: { description } }), not an Error, which the
      // request log showed as "[object Object]": keep its reason, and tell the student to try again.
      const detail = (error as { error?: { description?: string } })?.error?.description ?? (error instanceof Error ? error.message : JSON.stringify(error));
      console.error('Razorpay order failed:', detail);
      throw new ApiError(502, `Couldn't start the payment (${detail}). Please try again in a minute.`);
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
  return payment;
}

// The payer's contact details and a short, non-sensitive description of what
// they paid with (never full card numbers: Razorpay only gives the last 4).
function payerDetails(payment: Payments.RazorpayPayment) {
  const card = payment.card as { network?: string; last4?: string } | undefined;
  const detail =
    payment.method === 'upi' && payment.vpa
      ? `UPI · ${payment.vpa}`
      : payment.method === 'card' && card?.last4
        ? `${card.network ?? 'Card'} •••• ${card.last4}`
        : payment.method === 'netbanking' && payment.bank
          ? `Netbanking · ${payment.bank}`
          : payment.method === 'wallet' && payment.wallet
            ? `Wallet · ${payment.wallet}`
            : payment.method;
  return {
    method: payment.method,
    payerContact: payment.contact ? String(payment.contact) : null,
    payerEmail: payment.email || null,
    paymentDetail: detail || null,
  };
}

// Confirms the money was taken, then marks the payment paid and enrolls the
// student. Runs from both the checkout callback and the webhook, whichever
// arrives first, so it's idempotent. Orders not in our database (another app
// on the same Razorpay account) are rejected before anything is captured.
export async function completeOrder(orderId: string, paymentId: string) {
  const existing = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!existing?.studentId || !paymentGrantsSomething(existing)) throw new ApiError(404, 'Order not found');
  if (existing.status === 'refunded') throw new ApiError(409, 'This payment was refunded');
  const payer = existing.status === 'paid' ? undefined : payerDetails(await ensureCaptured(orderId, paymentId));
  const enrollment = await fulfilOrder(orderId, paymentId, payer);
  // Sent once per payment (it claims receiptSentAt), so the callback and the webhook can both call this.
  void sendReceipt(existing.id);
  // Their number from Razorpay's form, if they gave us none (before the email, so it shows there),
  // then admins who asked hear about it (once per payment, like the receipt).
  void adoptPayerPhone(existing.id)
    .catch((error) => console.error('saving the payer’s phone failed', error))
    .finally(() => notifyEnrollment(existing.id, 'checkout'));
  return enrollment;
}

async function fulfilOrder(orderId: string, paymentId: string, payer?: ReturnType<typeof payerDetails>) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!payment?.studentId || !paymentGrantsSomething(payment)) throw new ApiError(404, 'Order not found');
    const courseIds = coursesGrantedBy(payment);
    const studentId = payment.studentId;
    if (payment.status !== 'paid') {
      await syncReferralReward(tx, { ...payment, status: 'paid' });
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'paid',
          razorpayPaymentId: paymentId,
          ...(payer && { method: toMethod(payer.method), payerContact: payer.payerContact, payerEmail: payer.payerEmail, paymentDetail: payer.paymentDetail }),
        },
      });
    }
    // A bundle enrolls the student in each of its courses. A test series needs no row:
    // access to its tests follows the paid payment itself (mockTestAccess.ts).
    // Each course runs for its validity from now; buying an ended course again renews it.
    if (payment.status !== 'paid') await grantCourses(tx, studentId, courseIds, new Date());
    return { paymentId: payment.id };
  });
}

export async function failOrder(orderId: string) {
  await prisma.payment.updateMany({ where: { razorpayOrderId: orderId, status: 'pending' }, data: { status: 'failed' } });
}
