import type { HelpArticle } from '@/features/help/types';

// Overview and Content: the Dashboard, Courses, Bundles and both libraries.
export const CONTENT_ARTICLES: HelpArticle[] = [
  {
    slug: 'dashboard',
    title: 'Dashboard',
    group: 'Overview',
    page: 'dashboard',
    summary: 'The first page of the panel: total revenue, students and courses (each tile opens its page), the latest enrollments and payments, anything that needs your attention, and, at the bottom, the home page’s announcement and videos.',
    tasks: [
      {
        title: 'Put a short announcement on the home page',
        steps: [
          'At the bottom of the page, under **Home page announcement**, type one line in **Text**, e.g. “Kerala SET Economics is now open”.',
          'Optionally add a **Link** to a page on this site, starting with /, e.g. /course/kerala-set-economics.',
          'Tick **Show on the home page** and save. It appears above the home page heading with a “New” badge.',
          'Untick it when the news is old.',
        ],
      },
      {
        title: 'Change the videos on the home page',
        steps: [
          'At the bottom of the page, under **Home page videos**, **Video 1 (main)** is the one shown large; the others are listed beside it. There can be up to five.',
          'Press **Add a video** and paste its link in **YouTube link**. It has to be a full-length video, not a Short.',
          'Optionally type a **Title**. Left empty, the title on YouTube is used.',
          '**Move up** changes the order (move one to the top to make it the main video) and **Remove** takes one off.',
          'Press **Save**. New links are checked with YouTube first, then the videos show on the home page at once. With none in the list, the section is hidden.',
        ],
      },
      {
        title: 'Act on an alert',
        steps: [
          '**Needs your attention** appears at the top only when something is wrong: bunny.net credit running low, or a serious warning from the Server page.',
          'Press **Details** to open the page that explains it (Bunny or Server).',
        ],
      },
    ],
    notes: [
      'The announcement is for real news only, like a course launch. Countdowns and fake urgency aren’t allowed on the site.',
      'Low bunny.net credit also emails the full admins (at most once a day), so videos don’t stop playing unnoticed.',
      '**View as student** in the top bar opens the site as any signed-in student sees it: no drafts, locked lessons stay locked, no admin tools. It’s read-only; the yellow bar at the top has **Exit student view**. To see a particular student’s view, use **View as** on the Students page.',
      '**Pending payments** are checkouts that were started but not paid; its tile opens Follow-ups, which lists them by student. The other tiles open Courses, Students and Payments.',
    ],
    related: ['payments', 'follow-ups', 'bunny', 'server'],
  },
  {
    slug: 'courses',
    title: 'Courses',
    group: 'Content',
    page: 'courses',
    paths: ['/admin/courses'],
    summary: 'Every course with its status, price, students and rating. Create courses here, build their modules and lessons, publish them, and review changes sent by educators.',
    tasks: [
      {
        title: 'Create a course',
        steps: [
          'Press **New Course**.',
          'Fill in **Course details**: **Title**, **Description**, **Thumbnail** (16:9; **Design with text** makes one for you), **Price** and **Discount %**, **Validity (months)** (leave empty for **No end date**), the **Educator** and any **Co-educators**.',
          'Press **Next: Modules, Submodules & Lessons →**.',
          'Use **Add module**, then **Add submodule** and **Add lesson** inside it. Drag the handles to reorder.',
          'Give each lesson a video: drag one from the **Video pool** onto a lesson (or onto a submodule to make a new lesson with it), or choose it in the lesson.',
          'Tick **Free preview** on a lesson anyone may watch without buying.',
        ],
      },
      {
        title: 'Save, publish or announce it as coming soon',
        steps: [
          '**Save as Draft** keeps it hidden from students.',
          '**Save as Coming soon** lists it with its page, but nobody can buy it yet and even free previews stay closed until launch.',
          '**Publish** puts it on sale. It needs at least one lesson, and every lesson needs a video.',
        ],
      },
      {
        title: 'Choose the order courses show in',
        steps: [
          'Press **Change order** beside **New Course**.',
          'Drag a course by its handle (⠿), or press ⤒ / ⤓ to send it to the top or bottom.',
          'Press **Save order**. The home page shows the first 6 published or coming-soon courses in this order, and the Courses page (**Recommended**) lists them all in it.',
        ],
      },
      {
        title: 'Duplicate a course',
        steps: [
          'Press **Duplicate** on the course’s row (the **Copy** column), or at the top of its editor.',
          'Type the **Title of the copy**. If the course comes with test series or live series, you can tick to include the copy in them too.',
          'Press **Duplicate**. The copy opens in the editor as a **Draft**, with the same details, price, educators, modules and lessons, ready to change.',
          'Edit it like any course: rename, change the price, add, remove or reorder modules and lessons. The original stays exactly as it is.',
        ],
      },
      {
        title: 'Review a course an educator sent',
        steps: [
          'On Courses, choose **Waiting for review** in the review filter.',
          'Open the course. A review panel sits above the editor.',
          'For a new draft, publishing it is the approval. For changes to a course already on sale, press **Apply changes** to make them live.',
          'Or press **Send back with a note**, say what to change, and **Send back**. The educator sees your note above their editor.',
        ],
      },
      {
        title: 'See how each lesson is watched',
        steps: [
          'Open the course and press **Lesson analytics**.',
          'Each lesson shows Bunny’s views, how much of the video people watch (**Watched**), where viewers drop off (**Drop-off**) and how many students completed it.',
          'Click a lesson to see its retention curve in full.',
        ],
      },
    ],
    notes: [
      'The editor saves as you type: new and draft courses are saved to the server about 1.5 seconds after you stop typing. Edits to a published or coming-soon course are kept in your browser until you save, and reopening offers to restore them (or **Discard changes**).',
      'A course with students can’t be deleted. Unpublish it instead. Deleting one without students sends it to the Bin for 7 days.',
      'Changing **Validity (months)** only affects new purchases; people who already bought keep their end date.',
      'The **Course URL** follows the title while it’s a draft and stays fixed once it’s listed, unless you type a new one.',
      'An educator’s video can’t be used in a lesson until it’s approved (Video Library → Upload approvals).',
      'Courses have no PDF notes: notes and slides are sold on their own as **Study Materials**, and you can include one with a course there.',
      'A copy uses the same videos from the library (nothing is copied on Bunny). Changing which video a lesson uses affects only that course, but a video’s chapters, captions or thumbnail are set in the library and show in every course using it.',
      'Students, payments, ratings and bundles stay with the original; add the copy to a bundle yourself if you want it there.',
      'Coming-soon courses sit wherever you put them in the order (only the price and newest sorts on the Courses page move them last). New, duplicated and restored courses go to the end of the order.',
      'Educators can duplicate courses they teach, too: their copy is their own draft, free until you price it, and comes to you for review like any of theirs.',
    ],
    related: ['bundles', 'video-library', 'study-materials', 'educators', 'guide-launch-course'],
  },
  {
    slug: 'bundles',
    title: 'Bundles',
    group: 'Content',
    page: 'bundles',
    summary: 'Several courses sold together at one price, with their own page at /bundles/….',
    tasks: [
      {
        title: 'Make a bundle',
        steps: [
          'Press **New Bundle** and give it a **Title** and a description of who it’s for.',
          'Tick the courses, in the order they should show. Only published courses can be sold.',
          'Set the **Bundle price** in ₹. The page shows the saving against the courses’ own prices.',
          'Leave the URL blank to make it from the title, then set it to **Published**.',
        ],
      },
    ],
    notes: [
      'Publishing needs at least two published courses. The public only sees a bundle while every course in it is on sale.',
      'A student who already owns some of the courses pays less: the bundle price times the share of the courses still to buy.',
      'Editing a bundle never changes what past buyers got. Deleting it sends it to the Bin; its buyers keep their courses.',
    ],
    related: ['courses', 'coupons'],
  },
  {
    slug: 'video-library',
    title: 'Video Library',
    group: 'Content',
    page: 'library',
    summary: 'Your Bunny Stream videos, organized in collections like on bunny.net. Upload lesson videos here, set their chapters, captions and thumbnail, and share collections with educators.',
    tasks: [
      {
        title: 'Upload videos',
        steps: [
          'Open the library card, then a collection (or make one: type a **New collection name** and press **Create**).',
          'Drop video files on **Upload video to this collection**, or click it to browse.',
          'Each file uploads straight to Bunny, then shows **Processing on Bunny…** until it’s ready to use.',
        ],
      },
      {
        title: 'Set a video’s chapters, captions or thumbnail',
        steps: [
          'Click **Manage video** on its card.',
          '**Chapters**: a start time (m:ss) and a title for each part.',
          '**Captions**: pick the language, add a label and choose a .vtt or .srt file.',
          '**Thumbnail**: pick one of the frames, or keep Bunny’s automatic one.',
          'Changes apply to every lesson that uses the video.',
        ],
      },
      {
        title: 'Share a collection with educators',
        steps: [
          'Open the collection. Under **Educators who can use this collection**, choose for each educator **No access**, **Use** (its approved videos in their lessons) or **Use and upload**.',
          'Press **Save sharing**.',
          'An educator can only upload if their own **Library: can upload** switch is on (Educators page).',
        ],
      },
    ],
    notes: [
      'Collections and videos made on the bunny.net dashboard show up here by themselves within seconds.',
      'A video used by a lesson can’t be deleted. Deleting another sends it to the Bin; the file is removed from Bunny only after 7 days.',
      'Collections an educator made say “Made by …” on their card.',
      'Educators’ uploads wait for approval before anyone can use them; a yellow note on this page shows how many wait.',
    ],
    related: ['upload-approvals', 'file-library', 'educators', 'courses'],
  },
  {
    slug: 'upload-approvals',
    title: 'Upload approvals',
    group: 'Content',
    page: 'library',
    paths: ['/admin/library/approvals'],
    summary: 'Videos and PDFs uploaded by educators wait here until you approve them. Until then nobody can use them in a lesson or a study material, not even in a draft.',
    tasks: [
      {
        title: 'Approve or reject an upload',
        steps: [
          'When something waits, the Video Library and File Library show a yellow note: press **Review them**.',
          'Use **Open in …** to watch or read it in its collection first.',
          'Press **Approve**, and it can go into lessons (videos) or study materials (PDFs) straight away.',
          'Or press **Reject**, say why, and confirm. The educator sees your note beside the upload and can delete it.',
        ],
      },
    ],
    notes: [
      'A video can only be approved once Bunny has finished processing it.',
      'Something already used in a lesson or a study material can’t be rejected: take it out of there first.',
      'An educator whose **Library: uploads need an admin’s approval** switch is off skips this queue.',
    ],
    related: ['video-library', 'file-library', 'educators'],
  },
  {
    slug: 'file-library',
    title: 'File Library',
    group: 'Content',
    page: 'files',
    summary: 'The PDF notes and slides that study materials are made of, kept on Bunny Storage. Students read them on the site and can’t download them.',
    tasks: [
      {
        title: 'Upload PDFs',
        steps: [
          'Open the storage card, then a collection (or create one with **New collection name** and **Create**).',
          'Drop PDFs on the uploader (PDF only, up to 50 MB each). Save slides as PDF first.',
          'Drag the cards to change their order.',
        ],
      },
      {
        title: 'Sell PDFs to students',
        steps: [
          'Upload them here, then open **Study Materials** and drag them from the **File pool** into a study material’s submodules.',
        ],
      },
      {
        title: 'Rename a PDF or share a collection',
        steps: [
          'Click a file’s card (**Manage file**) to change its **Title**; study materials using it show the new name.',
          'Share a collection with educators the same way as videos, under **Educators who can use this collection**.',
        ],
      },
    ],
    notes: [
      'A PDF in a study material can’t be deleted. Deleting a collection sends it, with its files, to the Bin.',
      'Files added on the bunny.net dashboard don’t appear here; upload through this page.',
    ],
    related: ['study-materials', 'video-library', 'upload-approvals'],
  },
  {
    slug: 'study-materials',
    title: 'Study Materials',
    group: 'Content',
    page: 'study-materials',
    summary: 'PDF notes and slides sold as their own product, like a course: modules and submodules of PDFs from the File Library, with a page, a price and checkout. Students read them on the site only.',
    tasks: [
      {
        title: 'Make a study material',
        steps: [
          'Press **New Study material**: a title, the exam and a price. It opens in its editor.',
          'Under **2. Modules & PDFs**, start a module (pick a common name like **Unit-wise notes**, or **Add module**). Each module starts with a submodule; **Add submodule** adds more. Rename them in place.',
          'Pick a collection in the **File pool** on the left and drag PDFs onto a submodule (or onto a module, for its last submodule). Or use **Add PDFs** in a submodule.',
          'Drag a PDF by its handle to change its place, even into another submodule. The arrows move modules and submodules up and down.',
          'Switch **Free** on a PDF or two so students can see what they get before buying.',
          'Add a **Thumbnail** (16:9; **Design with text** makes one), a description, the **Discount %**, and under **4. Included with courses** the courses whose students get it free.',
          'Press **Save changes**, then **Publish** (or **Save and publish**). The checklist shows what’s missing.',
        ],
      },
      {
        title: 'Duplicate a study material',
        steps: [
          'Press **Duplicate** on its row (the **Copy** column), or at the top of its editor beside **Preview page**.',
          'Change **Title of the copy** if you like. If the original comes with courses, tick **Also give the copy to the students of** to include them too.',
          'Press **Duplicate**. The copy opens in the editor as a **Draft**, with the same description, thumbnail, exam, price and modules of PDFs, ready to change.',
          'The PDFs are the same File Library files, so renaming one renames it in both. Buyers and payments stay with the original.',
        ],
      },
      {
        title: 'Choose the order they show in',
        steps: [
          'Press **Change order** beside **New Study material**, drag rows or use ⤒ / ⤓, then **Save order**.',
          'The Study materials page and the home page show them in this order (within each exam).',
        ],
      },
    ],
    notes: [
      'Students read the PDFs only in the protected reader: no download or print, and their name and email over the pages.',
      'A free PDF still needs the student to sign in; everything else needs the study material, bought or with one of its courses.',
      'Buyers get every PDF it holds now, so PDFs you add later reach past buyers too.',
      'Deleting it sends it to the Bin; its buyers lose access until it’s restored. Its PDFs stay in the File Library.',
      'Record a sale made outside the site on **Payments** (pick the study material); a paid payment opens it.',
      'New and restored study materials go to the end of the order.',
    ],
    related: ['file-library', 'payments', 'coupons'],
  },
];
