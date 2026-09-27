import { failOrder, fulfilOrder, isValidWebhookSignature } from '@/server/razorpay';

// Razorpay -> us, for payments whose browser tab closed before
// /me/checkout/verify ran. Subscribe to payment.captured and payment.failed.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!isValidWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) {
    return Response.json({ message: 'Invalid signature' }, { status: 400 });
  }
  const event = JSON.parse(raw);
  const payment = event.payload?.payment?.entity;
  if (payment?.order_id) {
    if (event.event === 'payment.captured') await fulfilOrder(payment.order_id, payment.id, payment.method).catch(() => undefined);
    if (event.event === 'payment.failed') await failOrder(payment.order_id);
  }
  return new Response(null, { status: 204 });
}
