import PolicyPage, { type PolicySection } from '@/features/legal/components/PolicyPage';
import { COMPANY } from '@/features/legal/lib/company';

const SECTIONS: PolicySection[] = [
  {
    id: 'what-we-collect',
    title: 'What we collect',
    content: (
      <>
        <ul>
          <li>Your Google account&apos;s name, email address and profile photo, when you sign in with Google.</li>
          <li>The courses you buy, your payments&apos; status and amount, and your progress through each course.</li>
          <li>
            For each payment, the phone number and email you enter in Razorpay&apos;s checkout, and which payment method you used: your UPI ID, your card&apos;s network
            and last 4 digits, or your bank&apos;s name.
          </li>
          <li>Basic technical data (IP address, browser) in our server logs, used to keep the service secure.</li>
          <li>
            How you found us: the campaign tags in the link you arrived from (for example &quot;youtube&quot;), the name of the website that sent you, and any coupon
            code in that link. It&apos;s saved with your account when you sign up and with each payment. Arrivals by one of our campaign links are also counted per
            day, without anything that identifies you.
          </li>
          <li>
            Your mobile number, if you give it for WhatsApp updates, and whether you asked for reminders and course news (and when). Each email and WhatsApp message
            we send you is logged.
          </li>
        </ul>
        <p>We never see or store your full card number, CVV, UPI PIN or bank login: payments are handled entirely by Razorpay.</p>
      </>
    ),
  },
  {
    id: 'how-we-use-it',
    title: 'How we use it',
    content: (
      <>
        <ul>
          <li>To sign you in, give you access to the courses you bought and save your progress.</li>
          <li>To process payments and resolve payment problems.</li>
          <li>To protect course videos, your name and email are shown as a watermark on the video player while you watch.</li>
          <li>To answer your support requests.</li>
          <li>To email you a receipt for each course you buy.</li>
          <li>
            Only if you ask for updates (at checkout or on My learning): one reminder by email and WhatsApp when a checkout is left unpaid, and news about new
            courses. Turn this off any time on My learning or with the unsubscribe link in every such email.
          </li>
        </ul>
        <p>We don&apos;t sell your data.</p>
      </>
    ),
  },
  {
    id: 'who-we-share-it-with',
    title: 'Who we share it with',
    content: (
      <ul>
        <li>Google, for sign-in.</li>
        <li>Razorpay, to process payments.</li>
        <li>Bunny.net, which streams the course videos.</li>
        <li>Resend, which delivers our emails, and Meta&apos;s WhatsApp Business service, which delivers WhatsApp messages.</li>
        <li>
          Anthropic and OpenAI, whose assistants (Claude and ChatGPT) our team can use to run the website. They can read names, purchases, progress and test results, with email addresses,
          phone numbers and IP addresses hidden from them. They can&apos;t change anything unless one of us approves it.
        </li>
        <li>Google (Analytics and Ads) and Meta (Facebook and Instagram ads), only if you accept their cookies, as described below.</li>
        <li>Authorities, when the law requires it.</li>
      </ul>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    content: (
      <>
        <p>
          We use the cookies needed to keep you signed in, and one first-party cookie (<code>cl_src</code>, kept for 30 days) that remembers how you found us, as
          described above. It&apos;s only read by this website. A second one (<code>cl_consent</code>, kept for 180 days) remembers your answer to the cookie question.
        </p>
        <p>
          If you accept cookies in the banner, we also load Google Analytics, Google Ads and the Meta Pixel. They set their own cookies and tell Google and Meta which
          pages you visit and when you sign up or buy a course (the course and the price), so we can see which ads work and show our ads to people likely to be
          interested. If you decline, or don&apos;t answer, none of them is loaded. You can change your answer with &quot;Cookie settings&quot; at the bottom of every
          page.
        </p>
      </>
    ),
  },
  {
    id: 'how-long-we-keep-it',
    title: 'How long we keep it',
    content: <p>We keep your account for as long as you have one. Payment records are kept as long as tax law requires.</p>,
  },
  {
    id: 'your-rights',
    title: 'Your rights',
    content: (
      <p>
        You can ask us for a copy of your data, to correct it, or to delete your account, by emailing <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    content: (
      <p>
        {COMPANY.legalName}, {COMPANY.address}. Grievance officer: {COMPANY.grievanceOfficer}, <a href={`mailto:${COMPANY.grievanceEmail}`}>{COMPANY.grievanceEmail}</a>.
      </p>
    ),
  },
];

export default function PrivacyView() {
  return (
    <PolicyPage
      path="/privacy"
      title="Privacy policy"
      intro={`What personal data ${COMPANY.legalName} (“${COMPANY.brand}”, “we”) collects when you use this website, and how we use it.`}
      summary={[
        'We collect what we need to run your account, your payments and your progress.',
        'We never see your full card number, CVV, UPI PIN or bank login.',
        'We don’t sell your data.',
        'Ad and analytics cookies load only if you accept them in the cookie banner.',
        'You can ask for a copy of your data, or for your account to be deleted, at any time.',
      ]}
      sections={SECTIONS}
    />
  );
}
