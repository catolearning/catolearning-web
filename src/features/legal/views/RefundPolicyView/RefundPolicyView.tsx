import LegalPage from '@/features/legal/components/LegalPage';
import { COMPANY } from '@/features/legal/lib/company';

export default function RefundPolicyView() {
  return (
    <LegalPage title="Refund and cancellation policy">
      <h2>No refunds</h2>
      <p>
        All course purchases are final. Because you get full access to the course content as soon as your payment succeeds, we don&apos;t offer refunds once a course
        has been bought, whether or not you have watched it.
      </p>
      <p>Please read the course description and preview the free lessons, where available, before you buy.</p>
      <h2>Payment errors</h2>
      <p>
        If you were charged twice for the same course, or charged without getting access, email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> with the email you
        signed in with and the payment details. We&apos;ll either give you access or return the extra charge to your original payment method through Razorpay within 5–7
        working days.
      </p>
      <h2>Cancellations</h2>
      <p>Courses are one-time purchases, not subscriptions, so there is nothing to cancel and you&apos;re never charged again.</p>
      <h2>Contact</h2>
      <p>
        {COMPANY.legalName}, {COMPANY.address}. <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> · {COMPANY.phone}
      </p>
    </LegalPage>
  );
}
