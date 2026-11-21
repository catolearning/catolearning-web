import type { HelpArticle } from '@/features/help/types';

// People: students, enrollments, educators, colleges, and who can use this panel.
export const PEOPLE_ARTICLES: HelpArticle[] = [
  {
    slug: 'students',
    title: 'Students',
    group: 'People',
    page: 'students',
    summary: 'Everyone who has signed in with Google, with their college and how many courses they’re enrolled in.',
    tasks: [
      {
        title: 'Find or change a student',
        steps: [
          'Search by name, email or phone number, or filter by college or by whether they’re enrolled in a course.',
          'Click a row to edit their name, email, photo, college or phone numbers.',
        ],
      },
      {
        title: 'Save more than one phone number',
        steps: [
          '**Phone** is their main number (given at checkout, used for WhatsApp updates).',
          'Under **Other phone numbers**, add more, one per line, saying whose, e.g. “Mother: 98470 12345”.',
          'The same fields are on each enrollment on the Enrollments page. All the numbers appear in the enrollment emails to admins.',
        ],
      },
      {
        title: 'See the site as a particular student',
        steps: [
          'Press **View as** on the student’s row (the **See as** column; full admins only).',
          'The site opens on their **My learning**, as they see it: their courses (you can play the lessons), test series and results, study materials and what they can buy.',
          'It’s read-only: nothing you do is saved, bought or answered, and the video and PDF watermark shows your name, not theirs.',
          'A yellow bar at the top says whose view it is. Press **Exit student view** to come back here. Starting and ending it are recorded on the Activity page.',
        ],
      },
    ],
    notes: [
      'Accounts are made when someone first signs in with Google; there are no passwords.',
      'A student can be signed in on one device at a time. Signing in somewhere else signs the older device out within a few minutes, and it’s told why.',
      'Deleting a student deletes them outright (not to the Bin).',
    ],
    related: ['enrollments', 'colleges', 'payments'],
  },
  {
    slug: 'enrollments',
    title: 'Enrollments',
    group: 'People',
    page: 'enrollments',
    summary: 'Who has access to which course or test series, until when, and their progress.',
    tasks: [
      {
        title: 'Give a student a course by hand',
        steps: [
          'Press **New Enrollment**. In **Student**, type part of their name, email or phone number and pick them from the list, then choose the **Course or test series**.',
          'Enter the **Amount paid in ₹** (0 for a free place); it’s recorded as a paid payment, so the records match.',
          'Leave **Access until** blank to use the course’s own validity, or set a date.',
          'Optionally add the student’s phone numbers (main, and others like a parent’s). On a new enrollment they’re added to the numbers the student already has.',
        ],
      },
      {
        title: 'Extend or end someone’s access',
        steps: [
          'Click the enrollment and change **Access until** (courses only).',
          'Or press **Remove**: the student loses access, and its payment is marked refunded (a free one is deleted).',
        ],
      },
    ],
    notes: [
      'An enrollment whose end date has passed stays as a record but opens nothing. The student sees **Renew access** on My learning.',
      'Changing a course’s validity never changes enrollments already made.',
      'Bundles and paid payments create enrollments by themselves.',
    ],
    related: ['payments', 'students', 'courses'],
  },
  {
    slug: 'educators',
    title: 'Educators',
    group: 'People',
    page: 'educators',
    paths: ['/admin/educators'],
    summary: 'Teacher profiles shown on courses and the About page, and the accounts educators use to sign in to their own panel, where they write courses and tests for your review.',
    tasks: [
      {
        title: 'Add an educator and let them sign in',
        steps: [
          'Press **New Educator**: **Name**, **Photo**, **Bio**.',
          'In **Sign-in email**, type their Google account. When they sign in with it they get the educator panel (/educator). Leave it empty for a profile without sign-in.',
          'Set their library switches (below) and save.',
        ],
      },
      {
        title: 'Decide what they can do in the libraries',
        steps: [
          '**Library: can create collections**: they make their own video and PDF collections.',
          '**Library: can upload**: to their collections, and to shared ones marked **Use and upload**.',
          '**Library: can rename and delete their own uploads**.',
          '**Library: uploads need an admin’s approval**: on by default; their uploads wait in Upload approvals. Turn it off for someone you trust.',
          'Which collections they see is set on each collection’s page, under **Educators who can use this collection**.',
        ],
      },
      {
        title: 'See an educator’s panel as they see it',
        steps: ['Press **View panel** on their row. It opens read only.'],
      },
    ],
    notes: [
      'Educators see counts only: lessons, ratings and completion rates. Never money, student names, or how many students a course has.',
      'Their courses and tests go through your review before they’re published, and prices stay with admins.',
      'Clearing the sign-in email (or giving the profile to another email) makes the old account a student again.',
      'An admin email can’t be an educator, and an educator with a sign-in can’t be deleted until it’s cleared.',
    ],
    related: ['courses', 'video-library', 'upload-approvals', 'guide-educator-access'],
  },
  {
    slug: 'colleges',
    title: 'Colleges',
    group: 'People',
    page: 'colleges',
    paths: ['/admin/colleges'],
    summary: 'Group students by college, with a join link and QR code to share. It only groups them: it gives no access, prices or separate ranks.',
    tasks: [
      {
        title: 'Add a college and share its link',
        steps: [
          'Press **New College**: **College name**, **Place** (e.g. Kottayam), and a join code (leave it empty to make one from the name).',
          'Use **Copy link** or **QR code** to share it. Students who open it sign in with Google and join by themselves.',
          'Switch the link off when the college shouldn’t take more students; those already in it stay.',
        ],
      },
      {
        title: 'Add students yourself',
        steps: [
          'Open the college (its name or student count), then press **Add students**.',
          'Tick students who already have accounts, and/or paste emails, one per line or “Name, email” copied from a spreadsheet.',
          'Someone in another college is moved; an email with no account becomes a student account, linked when they sign in with Google.',
          'Use **Remove from college** on a row to take someone out; their account stays.',
        ],
      },
    ],
    notes: ['Deleting a college sends it to the Bin: its students are ungrouped, and grouped again if you restore it (unless they joined another meanwhile).'],
    related: ['students'],
  },
  {
    slug: 'staff-roles',
    title: 'Staff & roles',
    group: 'People',
    summary: 'Who can open this admin panel, and which pages each person can use. Only full admins see this page.',
    paths: ['/admin/admins'],
    tasks: [
      {
        title: 'Make a role',
        steps: [
          'Press **New role** and name it, e.g. “Content editor”.',
          'For every page choose **No access**, **View** (look, don’t change) or **Full**.',
        ],
      },
      {
        title: 'Give someone access',
        steps: [
          'Press **Add person**, type their **Google account email**, and choose **Full admin (everything)** or a role.',
          'They get the panel the next time they open it. Change their access later with **Edit**, or take it away with **Remove access**: they become a student again, keeping their account and purchases.',
        ],
      },
      {
        title: 'Choose who gets enrollment emails',
        steps: [
          'Under **Enrollment emails**, click a person.',
          'Set **Emails** to **Instantly (one email per enrollment)**, **Daily summary (around 8 pm India time)** or **Off**.',
          'Tick courses to hear only about those (a bundle counts through its courses), or tick none for every purchase, test and live series included.',
          'Save. Each enrollment is announced once, whether it was bought online or added on Enrollments or Payments.',
        ],
      },
    ],
    notes: [
      'People listed in the server’s settings (ADMIN_EMAILS) are always full admins and show as **Set on the server**.',
      'Nobody can change their own access, and a role still in use can’t be deleted.',
      'The server checks every request against the role, so a page that’s closed is closed, not just hidden.',
      'Help is open to everyone in the panel, showing articles for the pages their role opens.',
      'Enrollment emails go to admins only, never educators (they don’t see enrollment numbers). A daily summary isn’t sent on a day without enrollments.',
      'Reword them on **Email Templates** (“New enrollment” and “Daily enrollment summary”).',
    ],
    related: ['activity'],
  },
];
