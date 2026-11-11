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
        <li>
          How you found us: the campaign tags in the link you arrived from (for example &quot;youtube&quot;), the name of the website that sent you, and any coupon
          code in that link. It&apos;s saved with your account when you sign up and with each payment. Arrivals by one of our campaign links are also counted
          per day, without anything that identifies you.
        </li>
        <li>
          Your mobile number, if you give it for WhatsApp updates, and whether you asked for reminders and course news (and when). Each email and WhatsApp message we
          send you is logged.
        </li>
      </ul>
      <p>We never see or store your full card number, CVV, UPI PIN or bank login: payments are handled entirely by Razorpay.</p>
      <h2>How we use it</h2>
      <ul>
        <li>To sign you in, give you access to the courses you bought and save your progress.</li>
        <li>To process payments and resolve payment problems.</li>
        <li>To protect course videos, your name and email are shown as a watermark on the video player while you watch.</li>
        <li>To answer your support requests.</li>
        <li>To email you a receipt for each course you buy.</li>
        <li>
          Only if you ask for updates (at checkout or on My Enrollments): one reminder by email and WhatsApp when a checkout is left unpaid, and news about new courses.
          Turn this off any time on My Enrollments or with the unsubscribe link in every such email.
        </li>
      </ul>
      <p>We don&apos;t sell your data.</p>
      <h2>Who we share it with</h2>
      <ul>
        <li>Google, for sign-in.</li>
        <li>Razorpay, to process payments.</li>
        <li>Bunny.net, which streams the course videos.</li>
        <li>Resend, which delivers our emails, and Meta&apos;s WhatsApp Business service, which delivers WhatsApp messages.</li>
        <li>Google (Analytics and Ads) and Meta (Facebook and Instagram ads), only if you accept their cookies, as described below.</li>
        <li>Authorities, when the law requires it.</li>
      </ul>
      <h2>Cookies</h2>
      <p>
        We use the cookies needed to keep you signed in, and one first-party cookie (<code>cl_src</code>, kept for 30 days) that remembers how you found us, as described
        above. It&apos;s only read by this website. A second one (<code>cl_consent</code>, kept for 180 days) remembers your answer to the cookie question.
      </p>
      <p>
        If you accept cookies in the banner, we also load Google Analytics, Google Ads and the Meta Pixel. They set their own cookies and tell Google and Meta which
        pages you visit and when you sign up or buy a course (the course and the price), so we can see which ads work and show our ads to people likely to be
        interested. If you decline, or don&apos;t answer, none of them is loaded. You can change your answer with &quot;Cookie settings&quot; at the bottom of every page.
      </p>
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
