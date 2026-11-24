import type { HelpArticle } from '@/features/help/types';

// Sales and Marketing: payments, coupons, follow-ups, expenses, reports, campaigns, messages, the site's pages.
export const SALES_ARTICLES: HelpArticle[] = [
  {
    slug: 'payments',
    title: 'Payments',
    group: 'Sales',
    page: 'payments',
    summary: 'Every payment, paid or not. A payment’s status decides access: setting one to paid gives what it bought, and refunded takes it away.',
    tasks: [
      {
        title: 'Record a payment made outside the site',
        steps: [
          'Press **New Payment**. In **Student**, type part of their name, email or phone number and pick them from the list. Then choose **What was bought** (a course, bundle, test series, live test series or study material).',
          'Enter the **Amount**, **Method** and set **Status** to **Paid**. A paid bundle enrolls the student in each of its courses; a paid test series unlocks its tests; a paid study material opens its PDFs.',
        ],
      },
      {
        title: 'Refund a payment',
        steps: [
          'Refund the money in Razorpay first (the site doesn’t move money back by itself).',
          'Then open the payment here and set **Status** to **Refunded**. The student loses access straight away, except to a course another paid payment still covers.',
        ],
      },
    ],
    notes: [
      'Online payments go through Razorpay and turn **Paid** by themselves once Razorpay reports the money captured, even if the student closed the tab.',
      '**Pending** means a checkout was started but not paid; **Follow-ups** lists them by student.',
      'Every buyer gets an email receipt, once per payment (when email is set up).',
    ],
    related: ['enrollments', 'follow-ups', 'coupons', 'guide-refund'],
  },
  {
    slug: 'coupons',
    title: 'Coupons',
    group: 'Sales',
    page: 'coupons',
    summary: 'Discount codes, plus the referral codes students share and the rewards they earn.',
    tasks: [
      {
        title: 'Make a discount code',
        steps: [
          'On **Your codes**, press **New Coupon**.',
          'Type the **Code** (letters, numbers, - and _; students can type it in any case).',
          'Choose **Percent off** or **Rupees off** and the amount; it applies after the course’s own discount and never brings a price below ₹1.',
          'Choose what it **Works for** (everything, or a list of courses, bundles, series and study materials), optional start and end dates, **Total uses allowed** and **Once per student**.',
        ],
      },
      {
        title: 'Share a code',
        steps: [
          'Add ?coupon=CODE to a link, e.g. /course/<course>?coupon=CODE: the code is checked on arrival and filled in at checkout.',
          'Or let students type it on the course page or at checkout.',
        ],
      },
    ],
    notes: [
      'Only paid payments count as uses, so an abandoned checkout never uses up a code.',
      'Switch **Active** off to stop a code at once; deleting sends it to the Bin, and payments that used it keep the code.',
      '**Referral codes** belong to students: a friend gets a discount on their first course, and each paid referred sale gives the referrer a one-use reward code (**Referral rewards**), switched off again if that sale is refunded.',
      'Show a code’s real end date if you like, but no countdowns or “only N left”.',
    ],
    related: ['campaigns', 'marketing', 'payments'],
  },
  {
    slug: 'follow-ups',
    title: 'Unfinished checkouts (Follow-ups)',
    group: 'Sales',
    page: 'follow-ups',
    summary: 'Students who started a checkout but didn’t pay, one row per student and course, so you can follow up.',
    tasks: [
      {
        title: 'Follow up with a student',
        steps: [
          'Use the **WhatsApp** or **Email** links in **Contact** to write to anyone yourself.',
          'For students who asked for updates, **Send reminder** sends the site’s own reminder (**Remind again** after the first).',
        ],
      },
    ],
    notes: [
      'Students who asked for updates also get one automatic reminder about an hour after leaving checkout (within 48 hours).',
      'Students who didn’t ask for updates are never sent reminders by the site; contact them yourself only if it’s welcome.',
    ],
    related: ['payments', 'messages'],
  },
  {
    slug: 'expenses',
    title: 'Expenses',
    group: 'Sales',
    page: 'expenses',
    summary: 'What the platform spends, and the profit after it: this month, last month and the financial year (April–March), month by month and by category.',
    tasks: [
      {
        title: 'Record an expense',
        steps: [
          'Press **New Expense**: **Date paid**, **Amount (₹)**, **Category**, **Paid to**, how it was paid, the bill number and a note.',
          'Use **Download CSV** to hand the list to your accountant.',
        ],
      },
      {
        title: 'Bring in the provider bills',
        steps: [
          'DigitalOcean invoices and bunny.net top-ups are added by themselves every few hours, converted to rupees at that day’s rate.',
          'Press **Check for new bills** to look now.',
        ],
      },
    ],
    notes: [
      'An automatic expense you delete isn’t added back.',
      'Ad spend you enter on Campaigns counts here too, so don’t enter it twice.',
      'Money in is paid payments; refunds are left out.',
    ],
    related: ['campaigns', 'server', 'bunny'],
  },
  {
    slug: 'marketing',
    title: 'Marketing report',
    group: 'Marketing',
    page: 'marketing',
    summary: 'Where sign-ups and sales come from (traffic sources and campaigns), and how coupons are doing, for a period you choose.',
    tasks: [
      {
        title: 'Tag your links so they show up here',
        steps: [
          'Add utm tags to links you share, e.g. ?utm_source=instagram&utm_campaign=june-launch, or make the link on **Campaigns**, which tags it for you.',
          'A visitor’s first link is remembered, and their sign-up and later purchases are credited to it.',
        ],
      },
    ],
    notes: ['Only the source is stored (utm tags, ref, coupon, or the referring site’s name), never full addresses; the privacy page says so.'],
    related: ['campaigns', 'coupons'],
  },
  {
    slug: 'campaigns',
    title: 'Campaigns',
    group: 'Marketing',
    page: 'campaigns',
    paths: ['/admin/campaigns'],
    summary: 'One campaign per ad, post or poster, with its tracking link, QR code, spend and results: visits, sign-ups, sales, revenue and return on spend.',
    tasks: [
      {
        title: 'Set up a campaign',
        steps: [
          'Press **New Campaign**: a name, **Where it runs**, which page the **Link opens**, optional dates, and a **Coupon** to put in the link.',
          'Open it and use **Copy link** or **Download QR code** in the ad, post or poster.',
          'Add what you pay (ads, boosts, printing) under **Spend** to see the **Cost per sale** and **Return on spend**.',
        ],
      },
    ],
    notes: [
      'A campaign is credited with sign-ups and sales that came through its link, plus sales with its coupon within its dates, each once.',
      'Deleting one sends it to the Bin with its spend; its links keep working, but visits aren’t counted meanwhile.',
    ],
    related: ['marketing', 'coupons', 'expenses'],
  },
  {
    slug: 'messages',
    title: 'Messages',
    group: 'Marketing',
    page: 'messages',
    summary: 'Announce a course to students by email or WhatsApp, and see every message the site has sent.',
    tasks: [
      {
        title: 'Announce a course',
        steps: [
          'Under **Announce a course**, choose the course, the channels, and optionally a **Coupon code**.',
          'Press **Send** and confirm. It goes to students who asked for updates and don’t have the course yet, in the background.',
        ],
      },
      {
        title: 'Check what was sent',
        steps: ['**Sent messages** lists every email and WhatsApp with its status; press **View** to see an email as it was sent.'],
      },
    ],
    notes: [
      'Only students who ticked “send me updates” get announcements and reminders; receipts go to every buyer.',
      'The same course can’t be announced twice within 10 minutes.',
      'WhatsApp only sends templates Meta has approved; email wording is changed on **Email Templates**.',
    ],
    related: ['email-templates', 'follow-ups'],
  },
  {
    slug: 'email-templates',
    title: 'Email Templates',
    group: 'Marketing',
    page: 'email-templates',
    summary: 'The wording of every email the site sends (receipts, checkout reminders, announcements, live test reminders, and the enrollment emails to admins), with a live preview.',
    tasks: [
      {
        title: 'Reword an email',
        steps: [
          'Pick the email, change its subject and paragraphs.',
          'Click a box, then use **Insert student details** to add placeholders like the student’s first name.',
          'Check the preview on **Desktop** and **Phone**, and press **Send a test to me**.',
          'Press **Save**. **Reset to default** brings back the original wording.',
        ],
      },
    ],
    notes: ['Links, the order summary and the layout stay as they are; only the wording changes. Unknown placeholders are refused when you save.'],
    related: ['messages'],
  },
  {
    slug: 'testimonials',
    title: 'Testimonials',
    group: 'Marketing',
    page: 'testimonials',
    summary: 'Student quotes shown on the home page and the Testimonials page (/testimonials).',
    tasks: [
      {
        title: 'Add a testimonial',
        steps: [
          'Press **New Testimonial**: **Name**, **Role** (e.g. “UGC NET 2025, JRF”), **Photo**, **Rating** and their **Feedback**.',
          'Set **Display order** (lower shows first; blank puts it last).',
        ],
      },
    ],
    notes: [
      'Feedback has no length limit. The home page’s cards show the first few lines; clicking a card opens the whole testimonial, and /testimonials shows every one in full, in the same order. Line breaks you type are kept.',
      'Without a **Photo**, a plain avatar is shown.',
      'Use real students’ words, with their permission.',
    ],
  },
  {
    slug: 'about-page',
    title: 'About Page',
    group: 'Marketing',
    page: 'about-page',
    summary: 'The public About us page: heading, story, mission, the founder, the teachers and the platform team.',
    tasks: [
      {
        title: 'Edit the page',
        steps: [
          'Change the **Heading**, **Short introduction**, **Our story** and **Mission**.',
          'Fill in the **Founder** (name, title, photo and a message); leave the name empty to hide the card.',
          'Under **Teachers**, pick educators to show, in order (their photo and bio come from Educators), and add their links.',
          'Under **Platform team**, add people with a role, photo, bio and links.',
          'Save with the button or Ctrl/⌘+S. **View the page ↗** opens it.',
        ],
      },
    ],
    notes: [
      'Keep the story true: no invented numbers or results.',
      'Each card has a Share button with its own address (e.g. /about#founder); renaming someone changes it.',
    ],
    related: ['educators'],
  },
];
