import LegalPage from '@/features/legal/components/LegalPage';
import { COMPANY } from '@/features/legal/lib/company';

export default function PrivacyView() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        This policy explains what personal data {COMPANY.legalName} (&quot;{COMPANY.brand}&quot;, &quot;we&quot;) collects when you use this website, and how we use it.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Your Google account&apos;s name, email address and profile photo, when you sign in with Google.</li>
        <li>The courses you buy, your payments&apos; status and amount, and your progress through each course.</li>
        <li>
          For each payment, the phone number and email you enter in Razorpay&apos;s checkout, and which payment method you used: your UPI ID, your card&apos;s network and
          last 4 digits, or your bank&apos;s name.
        </li>
        <li>Basic technical data (IP address, browser) in our server logs, used to keep the service secure.</li>
      </ul>
      <p>We never see or store your full card number, CVV, UPI PIN or bank login: payments are handled entirely by Razorpay.</p>
      <h2>How we use it</h2>
      <ul>
        <li>To sign you in, give you access to the courses you bought and save your progress.</li>
        <li>To process payments and resolve payment problems.</li>
        <li>To protect course videos, your name and email are shown as a watermark on the video player while you watch.</li>
        <li>To answer your support requests.</li>
      </ul>
      <p>We don&apos;t sell your data or use it for advertising.</p>
      <h2>Who we share it with</h2>
      <ul>
        <li>Google, for sign-in.</li>
        <li>Razorpay, to process payments.</li>
        <li>Bunny.net, which streams the course videos.</li>
        <li>Authorities, when the law requires it.</li>
      </ul>
      <h2>Cookies</h2>
      <p>We use only the cookies needed to keep you signed in. There are no tracking or advertising cookies.</p>
      <h2>How long we keep it</h2>
      <p>We keep your account for as long as you have one. Payment records are kept as long as tax law requires.</p>
      <h2>Your rights</h2>
      <p>
        You can ask us for a copy of your data, to correct it, or to delete your account, by emailing <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
      <h2>Contact</h2>
      <p>
        {COMPANY.legalName}, {COMPANY.address}. Grievance officer: {COMPANY.grievanceOfficer}, <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
    </LegalPage>
  );
}
