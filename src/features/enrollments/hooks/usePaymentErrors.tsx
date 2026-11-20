'use client';

import { useState } from 'react';
import PaymentProblem from '@/features/enrollments/components/PaymentProblem';
import { PaymentCancelledError, PaymentVerifyError } from '@/features/enrollments/lib/razorpayCheckout';

// The checkout errors that aren't a plain toast: closing Razorpay's widget
// says nothing, and a payment taken but not yet confirmed gets a panel that
// stays up with its payment id. `handle` returns true when it dealt with one.
export function usePaymentErrors() {
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  const handle = (error: Error) => {
    if (error instanceof PaymentCancelledError) return true;
    if (error instanceof PaymentVerifyError) {
      setUnconfirmed(error.paymentId);
      return true;
    }
    return false;
  };

  const panel = unconfirmed ? <PaymentProblem paymentId={unconfirmed} onDismiss={() => setUnconfirmed(null)} /> : null;
  return { handle, panel };
}
