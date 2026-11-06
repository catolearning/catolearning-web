import Link from 'next/link';
import LegalPage from '@/features/legal/components/LegalPage';
import { COMPANY } from '@/features/legal/lib/company';

export default function TermsView() {
  return (
    <LegalPage title="Terms of service">
      <p>
        These terms apply to your use of {COMPANY.brand}, run by {COMPANY.legalName}. By signing in or buying a course you agree to them.
      </p>
      <h2>Your account</h2>
      <p>You sign in with your Google account and are responsible for what happens under it. One account is for one person.</p>
      <h2>Buying a course</h2>
      <ul>
        <li>Prices are in Indian rupees and include applicable taxes unless stated otherwise.</li>
        <li>Payments are processed by Razorpay. Access to the course is given right after your payment succeeds.</li>
        <li>A purchase gives you a personal, non-transferable licence to watch the course online for as long as it is offered on {COMPANY.brand}.</li>
      </ul>
      <h2>Delivery</h2>
      <p>
        Courses are digital and streamed online: nothing is shipped. Once paid, the course appears under My Enrollments straight away. If it doesn&apos;t, contact us and
        we&apos;ll sort it out within 24 hours.
      </p>
      <h2>Refunds</h2>
      <p>
        All purchases are final and non-refundable, except for payment errors such as a double charge. See our <Link href="/refund-policy">refund policy</Link>.
      </p>
      <h2>Acceptable use</h2>
      <ul>
        <li>Don&apos;t download, record, copy, share or resell course videos or materials.</li>
        <li>Don&apos;t share your account or try to get around the video protection.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>
      <h2>Content</h2>
      <p>
        Course content belongs to {COMPANY.legalName} and its educators. We work to keep it accurate and up to date, but it doesn&apos;t guarantee any exam result.
      </p>
      <h2>Liability</h2>
      <p>To the extent the law allows, our liability for any claim is limited to the amount you paid for the course concerned.</p>
      <h2>Changes</h2>
      <p>We may update these terms; the date at the top shows the latest version.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India. Courts in {COMPANY.jurisdiction} have exclusive jurisdiction.</p>
      <h2>Contact</h2>
      <p>
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> · {COMPANY.phone} · {COMPANY.address}
      </p>
    </LegalPage>
  );
}
