import PolicyPage, { type PolicySection } from '@/features/legal/components/PolicyPage';
import { COMPANY } from '@/features/legal/lib/company';

const SECTIONS: PolicySection[] = [
  {
    id: 'no-refunds',
    title: 'No refunds',
    content: (
      <>
        <p>
          All course purchases are final. Because you get full access to the course content as soon as your payment succeeds, we don&apos;t offer refunds once a
          course has been bought, whether or not you have watched it.
        </p>
        <p>Please read the course description and preview the free lessons, where available, before you buy.</p>
      </>
    ),
  },
  {
    id: 'payment-errors',
    title: 'Payment errors',
    content: (
      <p>
        If you were charged twice for the same course, or charged without getting access, email <a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a> with the email
        you signed in with and the payment details. We&apos;ll either give you access or return the extra charge to your original payment method through Razorpay
        within 5–7 working days.
      </p>
    ),
  },
  {
    id: 'cancellations',
    title: 'Cancellations',
    content: <p>Courses are one-time purchases, not subscriptions, so there is nothing to cancel and you&apos;re never charged again.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    content: (
      <p>
        {COMPANY.legalName}, {COMPANY.address}. <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> · {COMPANY.phone}
      </p>
    ),
  },
];

export default function RefundPolicyView() {
  return (
    <PolicyPage
      path="/refund-policy"
      title="Refund and cancellation policy"
      intro="What happens if something goes wrong with a payment, and why course purchases are final."
      summary={[
        'Course purchases are final once your payment goes through.',
        'Charged twice, or charged without getting access? We give you access or return the extra charge within 5–7 working days.',
        'There are no subscriptions, so there is nothing to cancel.',
      ]}
      sections={SECTIONS}
    />
  );
}
