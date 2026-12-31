import type { HelpArticle } from '@/features/help/types';

// System pages, and guides that span several pages.
export const SYSTEM_ARTICLES: HelpArticle[] = [
  {
    slug: 'server',
    title: 'Server',
    group: 'System',
    page: 'server',
    summary: 'Whether every part of the platform is up, with 90 days of uptime and every incident, then the health of the machine the site runs on: memory, CPU, disk, the database, backups and the HTTPS certificate, with DigitalOcean’s graphs and bill.',
    tasks: [
      {
        title: 'See whether everything is up',
        steps: [
          'Under **Status and uptime**, the banner says **All systems operational**, or which part is slow or failing.',
          'Each part (**Website**, **Database**, **Video (Bunny Stream)**, **PDF storage (Bunny Storage)**, **Payments (Razorpay)**, **Email (Resend)**) has a bar of the last 90 days: green fine, amber short problems or slow, red an outage of 5 minutes or more, gray nothing measured. Hover or tap a day to read it under the bar; phones show the last 30 days.',
          'The number on the right is its uptime over 90 days; the **Uptime** table gives 24 hours, 7, 30 and 90 days.',
          '**Website response time** shows how fast the site answered, over 24 hours or 7 days.',
          '**Incidents** lists each time a part failed: when, how long, and what happened. Every time the site itself was down is listed, to within a few seconds, however short: **Deploy** (it was restarting with a new release), **Restart** (it was stopped and started again), or a crash or server restart. The other parts need two failed checks in a row before one is recorded.',
        ],
      },
      {
        title: 'Add the outside check (UptimeRobot)',
        steps: [
          'The checks above run inside the app, so they can’t see the whole server going down while it’s down. UptimeRobot (free) checks the site from outside every 5 minutes.',
          'Sign up at uptimerobot.com and add an **HTTP(s)** monitor for the site’s address. In UptimeRobot’s alert settings you can also have it email or message you when the site is down.',
          'In UptimeRobot, open **Integrations & API** and create a **Read-only API key**.',
          'Ask whoever runs the server to put it in the server’s settings as UPTIMEROBOT_API_KEY and restart the app. A **From outside** row then appears with its own 90-day bar.',
        ],
      },
      {
        title: 'Check the site is healthy',
        steps: [
          'Look at the top: **Everything looks healthy**, or plain-words warnings saying what to do.',
          '**Safety** shows the **Last nightly backup** (and whether it was copied off the server) and when the **HTTPS certificate** expires.',
          '**History from DigitalOcean** shows memory, CPU, disk and network over the period you choose.',
        ],
      },
    ],
    notes: [
      'The website and database are checked every minute, the other parts every 5 minutes; parts whose keys aren’t set on the server show **Not set up here**. Checks are kept 14 days and daily totals about a year.',
      'When a part has been down 5 minutes, the full admins get an email (if email is set up), and another when it works again. Anything down right now also shows on the Dashboard.',
      'It refreshes every 15 seconds (the status section every minute). Serious warnings also show on the Dashboard.',
      '**Plan and billing** needs the DigitalOcean token in the server’s settings; without it those parts show “Not connected yet”.',
    ],
    related: ['bunny', 'logs', 'expenses'],
  },
  {
    slug: 'bunny',
    title: 'Bunny',
    group: 'System',
    page: 'bunny',
    summary: 'Video views and watch time, where students watch from, the most-watched videos, and the bunny.net balance, bill and bandwidth.',
    tasks: [
      {
        title: 'Keep videos playing',
        steps: [
          'Check the **Balance**. bunny.net is prepaid: when credit runs out, videos stop.',
          'Use **Top up on bunny.net** when it’s low. The Dashboard and an email warn the full admins when it’s getting low.',
        ],
      },
    ],
    notes: [
      'Each top-up is added to Expenses by itself, in rupees.',
      'The account figures need the bunny.net account key in the server’s settings; without it they show “Not connected yet”.',
      'Bunny counts every viewer, admins and previews included.',
    ],
    related: ['server', 'expenses', 'video-library'],
  },
  {
    slug: 'activity',
    title: 'Activity',
    group: 'System',
    page: 'activity',
    summary: 'Who changed what in this panel, kept for a year: every save, delete and restore, with the old and new values where they’re short.',
    tasks: [
      {
        title: 'Find out who changed something',
        steps: ['Search for the thing (e.g. a course or coupon), or filter by **Person**, **Page**, **What was done** and **Time range**.'],
      },
    ],
    notes: [
      'Saves by one person to one thing within 10 minutes fold into one row, and saves that change nothing aren’t listed.',
      'A change the AI assistant proposed is listed under the person who approved it, marked **via AI**.',
      'Who is in the panel right now shows as faces in the top bar; a page someone else is on, or editing, says so above its content.',
    ],
    related: ['logs', 'staff-roles'],
  },
  {
    slug: 'logs',
    title: 'Logs',
    group: 'System',
    page: 'logs',
    summary: 'Every request to the site in the last 7 days, with errors, for tracking down a problem.',
    tasks: [
      {
        title: 'Find an error',
        steps: [
          'Set **Level** to **Error (5xx)** or **Warning (4xx)**, or search by address, IP, status, error or user id.',
          'Click a row for its details.',
        ],
      },
    ],
    notes: ['Request bodies and passwords are never logged. Raise a ticket with what you found if something keeps failing.'],
    related: ['tickets', 'server'],
  },
  {
    slug: 'tickets',
    title: 'Tickets',
    group: 'System',
    page: 'tickets',
    summary: 'Bug reports and feature requests on a board: Backlog → To do → In progress → In review → Done.',
    tasks: [
      {
        title: 'Raise a ticket',
        steps: [
          'From any page, press **Report** in the top bar: it’s set to a bug about that page, with its address filled in.',
          'Or press **New ticket** on the board (or **+** on a column).',
          'Choose **Bug** or **Feature**, give it a title, priority, the page it’s about and who it’s for. For bugs, say the steps, what should happen and what happens instead.',
          'Add screenshots: **Add screenshots**, or click the box and paste (Ctrl/⌘+V), or drop them in.',
        ],
      },
      {
        title: 'Work through tickets',
        steps: [
          'Drag a card to another column, or within one to change its order. Or change **Status** inside the ticket.',
          'Comment at the bottom of a ticket; the history shows who moved, assigned or edited it.',
          'Close one without doing it by setting **Status** to **Won’t do** with a reason (e.g. “Duplicate of #4”).',
        ],
      },
    ],
    notes: [
      'Done tickets move to **Closed** 30 days after they’re done, as do Won’t do ones at once.',
      'Staff who can only view Tickets can read and comment but not raise, move or edit.',
    ],
  },
  {
    slug: 'ai-assistant',
    title: 'AI assistant',
    group: 'System',
    everyone: true,
    paths: ['/admin/assistant'],
    summary: 'Ask Claude or ChatGPT about this panel, or ask it to change something, from its own app. It reads and proposes; a change happens only when you approve it here.',
    tasks: [
      {
        title: 'Connect Claude',
        steps: [
          'In Claude, open Settings, then Connectors, and add a custom connector.',
          'Name it catolearning and paste the address shown under **Connect Claude or ChatGPT** (**Copy address**).',
          'Press Connect. This site opens: check it says it returns to claude.ai, then press **Allow**.',
          'Each admin connects their own. It sees only what their role can see.',
        ],
      },
      {
        title: 'Connect ChatGPT',
        steps: [
          'Use chatgpt.com in a browser. OpenAI offers this on Business, Enterprise and Edu plans, where a workspace owner or admin may have to add it.',
          'Open Plugins, press + and choose Add custom MCP server. Name it catolearning, paste the same address as the server URL and choose OAuth.',
          'Create it as a plugin and install it. When this site opens, check it says it returns to chatgpt.com, then press **Allow**.',
          'In a new chat, type @ and pick catolearning. ChatGPT may ask you to confirm a proposal too; nothing changes until you press **Approve** here.',
        ],
      },
      {
        title: 'Approve a change',
        steps: [
          'Ask in your own words, e.g. “Make a 20% coupon for the UGC NET course until January 31”. It replies with a link.',
          'Open the link, or find it under **Proposed changes**. Each step shows what it sets, or the old and new values.',
          'Read anything in red: publishing, prices, payments, messages to students and deletions.',
          'Press **Approve** to do it, or **Reject**. Then the assistant can tell you how it went.',
        ],
      },
      {
        title: 'Make a mock test from a question paper',
        steps: [
          'Attach the PDF or photos in the chat and ask for a mock test. Say the duration, marks and negative marks if the paper doesn’t.',
          'Open the link. Every question is shown as students will see it, with its answer marked.',
          'Press **Show only those to check** for answers the AI worked out itself (the paper had no key) and questions that need a figure.',
          'Press **Approve**. The test is made as a draft: add the figures in its editor, then publish it.',
        ],
      },
      {
        title: 'Disconnect an app',
        steps: ['Under **Connected to your account**, press **Disconnect**. It stops working at once.'],
      },
    ],
    notes: [
      'The assistant never sees emails or phone numbers. It does see names, purchases and results, and what it reads goes to the company that makes it: Anthropic for Claude, OpenAI for ChatGPT.',
      'It can’t touch staff and roles, upload images, videos or PDFs to the site, or delete anything for good from the Bin.',
      'Steps run in order and stop at the first one that fails. Steps already done stay done, and the page says which.',
      'If something changed after an edit was proposed to it, approving is refused so newer work isn’t overwritten: ask again.',
      'A proposal expires after 24 hours. Only you can see and approve yours.',
    ],
    related: ['mock-tests', 'activity', 'coupons'],
  },
  {
    slug: 'bin',
    title: 'Bin',
    group: 'System',
    page: 'bin',
    summary: 'Deleted content, kept for 7 days so it can be restored: courses, tests, series, videos, PDFs, collections, educators, coupons, campaigns, colleges, expenses, tickets and more.',
    tasks: [
      {
        title: 'Restore something',
        steps: ['Find it (search or filter by type) and press **Restore**. It comes back with everything that went with it.', 'Right after deleting, the **Undo** in the message does the same.'],
      },
    ],
    notes: [
      'After 7 days items are deleted for good; videos and PDFs are removed from Bunny only then.',
      'A restore can be refused with the reason, e.g. its address is now used by something else, or the collection it was in is gone.',
      'Students, staff, enrollments and payments aren’t binned: deleting them is final.',
      '**Delete forever** and **Empty Bin** can’t be undone.',
    ],
  },

  // ---- Guides ----------------------------------------------------------------------------------
  {
    slug: 'guide-launch-course',
    title: 'Launch a new course from start to finish',
    group: 'Guides',
    summary: 'The usual order of steps to get a course on sale.',
    tasks: [
      {
        title: 'Steps',
        steps: [
          'Upload its videos to a collection in the **Video Library**, and its notes to the **File Library**.',
          'Make sure the teacher has a profile on **Educators**.',
          'On **Courses**, press **New Course**, fill in the details and price, then build the modules and lessons from the pools.',
          'Optionally **Save as Coming soon** to announce it before it’s ready.',
          'Press **Publish** when every lesson has its video.',
          'Put a line on the **Dashboard**’s home page announcement, announce it on **Messages**, and make a **Campaign** link for your ads.',
        ],
      },
    ],
    related: ['courses', 'video-library', 'messages', 'campaigns'],
  },
  {
    slug: 'guide-run-live-test',
    title: 'Run a live mock test',
    group: 'Guides',
    summary: 'Hold a test for everyone at once, like the real exam.',
    tasks: [
      {
        title: 'Steps',
        steps: [
          'On **Mock Tests**, make a fresh test and keep it unpublished, so its answers stay private.',
          'On **Live Mock Tests**, press **New Live mock test**, pick the test, the start time and how long entry stays open, and publish it.',
          'To sell a series of them, make a **Live Test Series** first and use **Schedule several for a live series**.',
          'Students tap **Remind me**; when it starts they join from the mock tests page.',
          'When it ends, ranks appear and the paper stays for the series’ buyers to retake as practice.',
        ],
      },
    ],
    related: ['live-tests', 'live-series', 'mock-tests'],
  },
  {
    slug: 'guide-refund',
    title: 'Refund a student',
    group: 'Guides',
    summary: 'Give the money back and take the access away, keeping the records straight.',
    tasks: [
      {
        title: 'Steps',
        steps: [
          'Refund the money in Razorpay’s dashboard.',
          'On **Payments**, open the payment and set **Status** to **Refunded**. Access ends at once (a course another paid payment covers stays).',
          'If a referral reward came from that sale, it’s switched off by itself when unused.',
        ],
      },
    ],
    related: ['payments', 'enrollments'],
  },
  {
    slug: 'guide-educator-access',
    title: 'Give a teacher their own panel',
    group: 'Guides',
    summary: 'Let an educator write courses and tests, and use the libraries, with you reviewing before anything goes live.',
    tasks: [
      {
        title: 'Steps',
        steps: [
          'On **Educators**, open their profile and type their Google account in **Sign-in email**.',
          'Choose their library switches: create collections, upload, rename and delete their own uploads, and whether uploads need your approval.',
          'Share the collections they should use from each collection’s page (**Use** or **Use and upload**).',
          'They sign in with Google and land in their panel. Their courses and tests come to you to review: watch for **Waiting for review** on Courses and Mock Tests, and for uploads in **Upload approvals**.',
        ],
      },
    ],
    related: ['educators', 'upload-approvals', 'courses'],
  },
];
