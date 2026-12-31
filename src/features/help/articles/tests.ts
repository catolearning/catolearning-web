import type { HelpArticle } from '@/features/help/types';

// Mock tests: tests, test series, live tests and live series.
export const TEST_ARTICLES: HelpArticle[] = [
  {
    slug: 'mock-tests',
    title: 'Mock Tests',
    group: 'Mock tests',
    page: 'mock-tests',
    paths: ['/admin/mock-tests'],
    summary: 'Write mock tests and their questions, by hand or imported from a paper. The exam screen copies NTA’s, and students see their score, answers and rank after submitting.',
    tasks: [
      {
        title: 'Create a test',
        steps: [
          'Press **New Mock Test**, give it a **Title**, **Duration (minutes)**, its **Exam** (e.g. UGC NET Economics) and a short description. It opens in the editor.',
          'Under **Sections and marking**, add sections with **Add section**: each has **Marks per question** and **Negative marks per wrong answer**.',
          'Press **Add question**: pick the **Section**, type the question and the four options, tick the correct one, and add an **Explanation (shown after the test)**.',
          'Press **Publish** when every section has questions.',
        ],
      },
      {
        title: 'Import questions from a paper or spreadsheet',
        steps: [
          'In the editor, press **Import questions**.',
          '**From a question paper, with AI**: press **Copy AI prompt**, send it to an AI with the paper attached (PDF or photos), then paste the JSON it replies with, or save it as a .json file and choose it.',
          '**From a spreadsheet (CSV)**: columns section, question, option_a to option_d, answer (A–D), explanation. **Download a sample CSV** shows the layout.',
          'If any row is wrong, nothing is imported and the problems are listed, so fix them and try again.',
          'New section names become sections worth 2 marks each, with no negative marking; adjust them afterwards.',
          'Or attach the paper in Claude or ChatGPT and let it make the whole test for you to approve: see **AI assistant**.',
        ],
      },
      {
        title: 'Add tables, equations or an image to a question',
        steps: [
          'Under the question or explanation, **+ Add table** edits a table in a grid, and **+ Add equation** (or ∑ on an option) builds a formula with a live preview.',
          'Add an **Image** for a diagram, or for a whole question with its options as on NTA’s papers (then leave the text empty).',
          'Choose **Where the image goes**: above the question, between the question and options, or below the options.',
        ],
      },
      {
        title: 'Duplicate a test',
        steps: [
          'Press **Duplicate** on the test’s row (the **Copy** column), or at the top of its editor beside **Publish**.',
          'Change **Title of the copy** if you like, then press **Duplicate**.',
          'The copy opens in the editor as a **Draft**, with the same details, exam, duration, course offer, sections and questions, ready to change (for example, next year’s paper).',
          'Attempts, results, test series and live tests stay with the original, and the copy is the admins’ (no educator). Add it to a series yourself if it should be sold.',
        ],
      },
      {
        title: 'See who took a test',
        steps: [
          'Press **Attempts** in the editor (or the attempt count in the list).',
          'Each attempt shows its status (**In progress**, **Submitted** or **Time up**), score and time; **First attempts only (ranked)** shows the leaderboard order.',
        ],
      },
      {
        title: 'Let an educator edit a test',
        steps: [
          'Open the test and, under **Educator**, pick them and press **Save**. **None (admins only)** takes it back.',
          'It shows under **Mock tests** in their educator panel. While it’s a draft they edit it and press **Submit for review**; once it’s published they press **Make changes**, and you apply their changes (below).',
          'They can never publish, add it to a test series or set the course offer. They see its results as counts only, never names.',
          'The educator needs a sign-in email on the **Educators** page to open their panel.',
        ],
      },
      {
        title: 'Review a test an educator wrote',
        steps: [
          'Filter the list by **Waiting for review**.',
          'For a new test, publishing it is the approval. For changes to a published test, open **Changes to review →** and press **Apply changes**.',
          'Or press **Send back with a note** and say what to change.',
        ],
      },
    ],
    notes: [
      'Answers count only once the student presses **Save & Next** or **Save & Mark for Review**, like the real exam. That’s deliberate.',
      'Scores are stored at submit, so editing questions later doesn’t change old results. Rank uses each student’s first attempt.',
      'A test that’s part of a published test series is locked to its buyers (except free previews); a test in no published series is free for everyone signed in.',
      'Deleting a test with attempts asks first and takes the attempts with it. It goes to the Bin for 7 days.',
      'In questions, a money sign is written \\$ (a plain $ starts an equation).',
      'While an educator has proposed changes waiting on a test, you can’t give it to someone else: apply them, or send them back for the educator to discard, first. Changing the educator clears any review in progress.',
    ],
    related: ['test-series', 'live-tests', 'guide-run-live-test'],
  },
  {
    slug: 'test-series',
    title: 'Test Series',
    group: 'Mock tests',
    page: 'test-series',
    paths: ['/admin/test-series'],
    summary: 'How mock tests are sold: a series groups tests into sections (e.g. “Previous year papers” → “2024”) with a price, page and checkout, like a course.',
    tasks: [
      {
        title: 'Build a series',
        steps: [
          'Press **New Test series**, give it a title and exam. It opens in its editor.',
          'Start a section (pick a common name like **Previous year papers** or make your own), add sub-sections, then **Add tests** to each.',
          'Mark one test as a **Free preview** so students can try before buying.',
          'Set the price, **Discount %**, description and **Thumbnail** (16:9; **Design with text** makes one).',
          'Under the courses list, tick courses whose students get the series included.',
          'Press **Save changes**, then **Publish** (or **Save and publish**). The checklist shows what’s missing.',
        ],
      },
    ],
    notes: [
      'Publishing needs at least one published test in it.',
      'Buyers get every test the series lists now, so tests you add later reach past buyers too.',
      'Unpublishing or deleting a series makes its tests free again until it’s back.',
      'The **Exam** groups series on the mock tests page; pick one already used so they sit together.',
      '**Change order** (beside **New Test series**) sets the order: drag rows or use ⤒ / ⤓, then **Save order**. Series show in it within each exam’s tab, the exam tabs follow the order of each exam’s first series, and the home page shows the first 6 paid ones. New and restored series go to the end.',
    ],
    related: ['mock-tests', 'coupons', 'live-series'],
  },
  {
    slug: 'live-tests',
    title: 'Live Mock Tests',
    group: 'Mock tests',
    page: 'live-tests',
    summary: 'Hold a test at a set time for everyone, like the real exam: one attempt each, a shared deadline, and ranks published when it ends.',
    tasks: [
      {
        title: 'Schedule one live test',
        steps: [
          'Press **New Live mock test**.',
          'Pick the **Mock test to hold live**. Use a fresh, unpublished test so its answers stay private until the live test.',
          'Set **Starts at (your local time)** and **Entry closes this many minutes after the start**.',
          'Choose who can join: part of a live test series (its buyers), or **Free for every signed-in student**.',
          'Tick **Published (shown on the mock tests page)** and save.',
        ],
      },
      {
        title: 'Schedule a run for a live series',
        steps: [
          'Press **Schedule several for a live series**.',
          'Pick the **Live test series**, tick the tests in the order they’re held, set when the first one starts, then **Then one every … days**.',
          'Check **The schedule** preview and save.',
        ],
      },
    ],
    notes: [
      'Everyone’s deadline is the start time plus the test’s duration; late joiners lose the minutes they missed.',
      'Scores and answers show when a student submits, but ranks wait until the live test ends.',
      'While a published live test hasn’t ended, its test can’t be taken for practice. Afterwards the series’ buyers can retake it as practice.',
      'Students can tap **Remind me** and get an email in the hour before (when email is set up). **Reminders** shows who asked.',
      'A live test that has been taken keeps its test and start time; a test with a live run can’t be deleted.',
    ],
    related: ['live-series', 'mock-tests', 'guide-run-live-test'],
  },
  {
    slug: 'live-series',
    title: 'Live Test Series',
    group: 'Mock tests',
    page: 'live-series',
    summary: 'Sell a run of live tests (e.g. every Sunday) as one product, with its own page, checkout and an overall rank across its tests.',
    tasks: [
      {
        title: 'Create a live series',
        steps: [
          'Press **New Live test series**: title, exam, description, **Thumbnail (16:9, 1280×720)**, price and **Discount %**.',
          'A price of 0 makes it free for every signed-in student, papers included.',
          'Tick **Included with these courses** if those courses’ students should get it.',
          'Add its live tests on **Live Mock Tests** (one by one, or **Schedule several for a live series**).',
          'Tick **Published (on sale; needs a published live test in it)**.',
        ],
      },
    ],
    notes: [
      'Its page lists the schedule (“Live test 3 of 10”), each student’s own scores and the overall rank: scores added across ended live tests.',
      'After each live test ends, its paper stays for the series’ buyers to retake as practice.',
      'Deleting it sends it to the Bin; its live tests stay as one-offs and link back if you restore it.',
      '**Change order** (beside **New Live test series**) sets the order they show in on the Mock tests page: drag rows or use ⤒ / ⤓, then **Save order**. New and restored ones go to the end.',
    ],
    related: ['live-tests', 'test-series'],
  },
];
