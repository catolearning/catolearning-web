import { ApiError } from '@/api/errors';
import { failOrder, fulfilOrder, isValidWebhookSignature } from '@/server/razorpay';

// Razorpay -> us, for payments whose browser tab closed before
// /me/checkout/verify ran. Subscribe to payment.captured and payment.failed.
// A 5xx makes Razorpay retry, so errors are reported, not swallowed:
// fulfilOrder/failOrder are idempotent, retries are safe.
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (!isValidWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) {
      return Response.json({ message: 'Invalid signature' }, { status: 400 });
    }
    const event = JSON.parse(raw);
    const payment = event.payload?.payment?.entity;
    if (payment?.order_id) {
      if (event.event === 'payment.captured') {
        // An order we never created (another app on the same Razorpay account) is acknowledged, not retried.
        await fulfilOrder(payment.order_id, payment.id, payment.method).catch((error) => {
          if (!(error instanceof ApiError && error.status === 404)) throw error;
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
