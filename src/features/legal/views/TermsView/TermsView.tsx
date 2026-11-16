import Link from 'next/link';
import PolicyPage, { type PolicySection } from '@/features/legal/components/PolicyPage';
import { COMPANY } from '@/features/legal/lib/company';

const SECTIONS: PolicySection[] = [
  {
    id: 'account',
    title: 'Your account',
    content: <p>You sign in with your Google account and are responsible for what happens under it. One account is for one person.</p>,
  },
  {
    id: 'buying',
    title: 'Buying a course',
    content: (
      <ul>
        <li>Prices are in Indian rupees and include applicable taxes unless stated otherwise.</li>
        <li>Payments are processed by Razorpay. Access to the course is given right after your payment succeeds.</li>
        <li>
          Some courses give access for a set time (for example 1 year), shown on the course page and at checkout. It counts from the day you pay; after that the
          course is locked until you buy it again. Courses that show no period have no end date.
        </li>
        <li>A purchase gives you a personal, non-transferable licence to watch the course online for as long as it is offered on {COMPANY.brand}.</li>
      </ul>
    ),
  },
  {
    id: 'delivery',
    title: 'Delivery',
    content: (
      <p>
        Courses are digital and streamed online: nothing is shipped. Once paid, the course appears under My Enrollments straight away. If it doesn&apos;t, contact us and
        we&apos;ll sort it out within 24 hours.
      </p>
    ),
  },
  {
    id: 'refunds',
    title: 'Refunds',
    content: (
      <p>
        All purchases are final and non-refundable, except for payment errors such as a double charge. See our <Link href="/refund-policy">refund policy</Link>.
      </p>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    content: (
      <>
        <ul>
          <li>Don&apos;t download, record, copy, share or resell course videos or materials.</li>
          <li>Don&apos;t share your account or try to get around the video protection.</li>
        </ul>
        <p>We may suspend accounts that break these rules.</p>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Content',
    content: (
      <p>
        {`Course content belongs to ${COMPANY.legalName} and its educators.`} We work to keep it accurate and up to date, but it doesn&apos;t guarantee any exam result.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Liability',
    content: <p>To the extent the law allows, our liability for any claim is limited to the amount you paid for the course concerned.</p>,
  },
  { id: 'changes', title: 'Changes', content: <p>We may update these terms; the date at the top shows the latest version.</p> },
  {
    id: 'governing-law',
    title: 'Governing law',
    content: <p>These terms are governed by the laws of India. Courts in {COMPANY.jurisdiction} have exclusive jurisdiction.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    content: (
      <p>
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> · {COMPANY.phone} · {COMPANY.address}
      </p>
    ),
  },
];

export default function TermsView() {
  return (
    <PolicyPage
      path="/terms"
      title="Terms of service"
      intro={`These terms apply to your use of ${COMPANY.brand}, run by ${COMPANY.legalName}. By signing in or buying a course you agree to them.`}
      summary={[
        'You sign in with Google, and one account is for one person.',
        'Courses are streamed online, and open as soon as your payment goes through.',
        'If a course gives access for a set time, the course page and checkout say so before you pay.',
        'Purchases are final, except for payment errors such as a double charge.',
        'Don’t download, record or share the videos, or share your account.',
      ]}
      sections={SECTIONS}
    />
  );
}
