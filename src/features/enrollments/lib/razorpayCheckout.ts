import type { PaymentMethod } from '@/features/enrollments/types';

// Razorpay's hosted checkout widget, wrapped as a promise: resolves with the
// signed payment result, rejects once the buyer closes it without paying.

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

/** The buyer closed the widget without trying to pay: not an error to show. */
export class PaymentCancelledError extends Error {
  constructor() {
    super('Payment cancelled');
    this.name = 'PaymentCancelledError';
  }
}

/** Razorpay took the money but our server couldn't confirm it yet; the webhook will finish it. */
export class PaymentVerifyError extends Error {
  readonly paymentId: string;

  constructor(paymentId: string, message: string) {
    super(message);
    this.name = 'PaymentVerifyError';
    this.paymentId = paymentId;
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
    // A failed attempt leaves the widget open for the buyer to retry, so a
    // failure is only remembered; the promise settles on success or on close.
    let lastFailure: string | null = null;
    const widget = new window.Razorpay!({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'catolearning',
      // Shown in the popup's header (a coloured band), so it's the mark on a white tile; Razorpay wants an absolute URL.
      image: `${window.location.origin}/assets/brand/logo-256.png`,
      description: order.courseTitle,
      prefill: { ...order.prefill, method },
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
        resolve({ orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature }),
      modal: { ondismiss: () => reject(lastFailure ? new Error(lastFailure) : new PaymentCancelledError()) },
    });
    widget.on('payment.failed', (response) => {
      lastFailure = response.error.description || 'Payment failed';
    });
    widget.open();
  });
}
