import type { PaymentMethod } from '@/features/enrollments/types';

// Razorpay's hosted checkout widget, wrapped as a promise: resolves with the
// signed payment result, rejects if the buyer closes it or the payment fails.

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export interface RazorpayOrder {
  orderId: string;
  amount: number;
  currency: 'INR';
  keyId: string;
  courseTitle: string;
  prefill: { name: string; email: string };
}

export interface RazorpayResult {
  orderId: string;
  paymentId: string;
  signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', handler: (response: { error: { description: string } }) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Could not load the payment widget'));
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

export async function payWithRazorpay(order: RazorpayOrder, method: PaymentMethod): Promise<RazorpayResult> {
  await loadScript();
  return new Promise((resolve, reject) => {
    const widget = new window.Razorpay!({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'catolearning',
      description: order.courseTitle,
      prefill: { ...order.prefill, method },
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
        resolve({ orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature }),
      modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
    });
    widget.on('payment.failed', (response) => reject(new Error(response.error.description || 'Payment failed')));
    widget.open();
  });
}
