import { ApiError } from '@/api/errors';
import { completeOrder, failOrder, isValidWebhookSignature } from '@/server/razorpay';

// Razorpay -> us, for payments whose browser tab closed before
// /me/checkout/verify ran. Subscribe to payment.authorized, payment.captured
// and payment.failed (authorized covers accounts set to manual capture:
// completeOrder captures it). A 5xx makes Razorpay retry, so errors are
// reported, not swallowed: completeOrder/failOrder are idempotent.
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (!isValidWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) {
      return Response.json({ message: 'Invalid signature' }, { status: 400 });
    }
    const event = JSON.parse(raw);
    const payment = event.payload?.payment?.entity;
    if (payment?.order_id) {
      if (event.event === 'payment.authorized' || event.event === 'payment.captured') {
        // Acknowledged, not retried: an order we never created (another app on
        // the same Razorpay account), or one an admin already refunded.
        await completeOrder(payment.order_id, payment.id).catch((error) => {
          if (!(error instanceof ApiError && (error.status === 404 || error.status === 409))) throw error;
        });
      }
      if (event.event === 'payment.failed') await failOrder(payment.order_id);
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ message: error.message }, { status: error.status });
    console.error('Razorpay webhook failed', error);
    return Response.json({ message: 'Webhook processing failed' }, { status: 500 });
  }
}
