import { assets } from '@/assets/assets';
import type { Course, CourseRating, Lesson, Submodule, Module } from '@/features/courses/types';
import type { Enrollment, Payment } from '@/features/enrollments/types';
import type { Testimonial } from '@/features/home/types';
import type { CaptionTrack, ChapterMarker, Library, Video, VideoStatus } from '@/features/library/types';
import type { Educator, Student } from '@/features/people/types';

// Test data loaded by prisma/seed.ts. Normalized like the database: rows
// reference each other by id only.

// Slugs come from the titles when seeding (see seed.ts).
type CourseRecord = Omit<Course, 'outline' | 'educator' | 'enrollmentCount' | 'isComingSoon' | 'slug' | 'validityMonths' | 'coEducators' | 'updatedAt'>;
type EducatorRecord = Omit<Educator, 'courseCount' | 'account' | 'abilities'>;
// Seeded students aren't in a college.
type StudentRecord = Omit<Student, 'enrollmentCount' | 'college' | 'collegeJoinedAt' | 'phone' | 'otherPhones'>;
type EnrollmentRecord = Omit<Enrollment, 'student' | 'course' | 'paymentStatus' | 'kind' | 'testSeriesId' | 'testSeries' | 'payment' | 'expiresAt' | 'studentPhones'>;
// Demo payments were recorded by hand, so they have no Razorpay payer details.
type PaymentRecord = Omit<Payment, 'student' | 'course' | 'razorpayPaymentId' | 'payerContact' | 'payerEmail' | 'paymentDetail' | 'listPrice' | 'couponCode' | 'bundleId' | 'bundle' | 'testSeriesId' | 'testSeries' | 'liveSeriesId' | 'liveSeries' | 'studyMaterialId' | 'studyMaterial'>;
interface ProgressRecord {
  _id: string;
  studentId: string;
  courseId: string;
  lessonCompleted: string[];
}

// Lessons play a public YouTube sample so courses work without Bunny keys.
// Library videos below have made-up Bunny GUIDs, so they list and edit in
// the admin panel but don't play.
const SAMPLE_LESSON_URL = 'https://youtu.be/M7lc1UVf-VE';

// ---- Educators ------------------------------------------------------------

const educators: EducatorRecord[] = [
  {
    _id: 'edu_arjun',
    name: 'Dr. Arjun Rao',
    imageUrl: assets.profile_img,
    bio: 'PhD (JNU). Has taught micro and macro theory to IES and NET aspirants for twelve years.',
  },
  {
    _id: 'edu_meera',
    name: 'Dr. Meera Iyer',
    imageUrl: assets.profile_img_2,
    bio: 'Public finance specialist who spent a decade evaluating UPSC Mains answer scripts.',
  },
  {
    _id: 'edu_sanjay',
    name: 'Prof. Sanjay Kulkarni',
    imageUrl: assets.profile_img_3,
    bio: 'Former Kerala PSC HSST panel member, focused on development economics and planning.',
  },
  {
    _id: 'edu_fatima',
    name: 'Fatima Sheikh',
    imageUrl: assets.profile_img_1,
    bio: 'Econometrician at a policy think tank. Teaches applied statistics with real Indian datasets.',
  },
];

// ---- Courses --------------------------------------------------------------

// Course content is three levels deep: modules, each holding submodules,
// each holding lessons (the leaf level a video attaches to).
type LessonSeed = [title: string, minutes: number];
type SubmoduleSeed = [title: string, lessons: LessonSeed[]];
type ModuleSeed = [title: string, submodules: SubmoduleSeed[]];

// The first lesson of every course is a free preview.
const buildContent = (modules: ModuleSeed[]): Module[] =>
  modules.map(([moduleTitle, submodules], m) => {
    const moduleId = `module${m + 1}`;
    return {
      moduleId,
      moduleOrder: m + 1,
      moduleTitle,
      moduleContent: submodules.map(([submoduleTitle, lessons], s): Submodule => {
        const submoduleId = `${moduleId}_sub${s + 1}`;
        return {
          submoduleId,
          submoduleOrder: s + 1,
          submoduleTitle,
          submoduleContent: lessons.map(
            ([lessonTitle, lessonDuration], l): Lesson => ({
              lessonId: `${submoduleId}_lesson${l + 1}`,
              lessonOrder: l + 1,
              lessonTitle,
              lessonDuration,
              lessonUrl: SAMPLE_LESSON_URL,
              isPreviewFree: m === 0 && s === 0 && l === 0,
            })
          ),
        };
      }),
    };
  });

const description = (heading: string, paragraphs: string[], points: string[]) =>
  `<h2>${heading}</h2>${paragraphs.map((p) => `<p>${p}</p>`).join('')}<ul>${points.map((p) => `<li>${p}</li>`).join('')}</ul>`;

// Ratings are filled in below, from students actually enrolled.
const courses: CourseRecord[] = [
  {
    _id: 'course_ies',
    courseTitle: 'IES/ESE Economics Complete Course',
    courseDescription: description(
      'Everything the Indian Economic Service exam tests, in one course',
      [
        'Micro, macro and the Indian economy, mapped line by line to the official IES syllabus.',
        'Each chapter ends with past-paper questions and a model answer, so you practise the writing the UPSC expects.',
      ],
      ['Consumer, producer and welfare theory from first principles', 'Growth models and open-economy macro', 'Answer-writing drills for General Economics I, II and III']
    ),
    courseThumbnail: assets.course_ies_thumbnail,
    coursePrice: 4999,
    discount: 20,
    isPublished: true,
    createdAt: '2026-03-02T00:00:00.000Z',
    educatorId: 'edu_arjun',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Microeconomic Theory',
        [
          ['Consumer Theory', [['Welcome and How to Use This Course', 6], ['Utility and Preferences', 18], ['Indifference Curves and Budget Lines', 22], ['Income and Substitution Effects', 25]]],
          ['Producer Theory', [['Production Functions', 20], ['Cost Curves in the Short and Long Run', 24], ['Returns to Scale', 16]]],
          ['Markets', [['Perfect Competition', 21], ['Monopoly and Price Discrimination', 26], ['Oligopoly and Game Theory', 28]]],
        ],
      ],
      [
        'Macroeconomic Theory',
        [
          ['National Income', [['Measuring GDP', 18], ['The Keynesian Cross', 22]]],
          ['IS-LM and Beyond', [['Deriving IS and LM', 27], ['Fiscal and Monetary Policy in IS-LM', 24], ['The Mundell-Fleming Model', 29]]],
        ],
      ],
      [
        'Growth and Development',
        [['Growth Models', [['Harrod-Domar', 19], ['Solow and the Steady State', 26], ['Endogenous Growth', 23]]]],
      ],
    ]),
  },
  {
    _id: 'course_upsc',
    courseTitle: 'UPSC CSE Economics Optional (Paper I & II)',
    courseDescription: description(
      'Score high in the Economics optional',
      [
        'Covers both papers of the CSE Economics optional, with Paper II tied closely to current policy.',
        'Lectures work through Budget documents and the Economic Survey, which is the material Mains answers draw on.',
      ],
      ['Planning, liberalisation and structural change', 'Poverty, inequality and employment, using official data', 'Fiscal federalism and the GST']
    ),
    courseThumbnail: assets.course_upsc_thumbnail,
    coursePrice: 5999,
    discount: 15,
    isPublished: true,
    createdAt: '2026-03-18T00:00:00.000Z',
    educatorId: 'edu_meera',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Paper I: Theory',
        [
          ['Advanced Micro', [['Course Orientation', 8], ['Marshallian and Walrasian Approaches', 24], ['Welfare Economics', 27]]],
          ['Money and Banking', [['Theories of Money Demand', 22], ['Central Banking', 20]]],
        ],
      ],
      [
        'Paper II: Indian Economy',
        [
          ['Pre- and Post-Independence', [['The Colonial Economy', 18], ['Planning Era 1951-1991', 25], ['The 1991 Reforms', 23]]],
          ['Public Finance', [['Union Budget, Explained', 26], ['Taxation and the GST', 24], ['Fiscal Federalism and Finance Commissions', 22]]],
        ],
      ],
    ]),
  },
  {
    _id: 'course_netset',
    courseTitle: 'UGC NET/SET Economics Crash Course',
    courseDescription: description(
      'Clear NET/SET Economics in twelve weeks',
      [
        'A compact course for the objective NET/SET paper. Every unit is cut down to what gets asked.',
        'Each unit ends with a timed practice set of 30 questions and worked solutions.',
      ],
      ['All ten units of the NET syllabus', 'Shortcuts for numerical questions', 'Five full-length mock tests']
    ),
    courseThumbnail: assets.course_netset_thumbnail,
    coursePrice: 2499,
    discount: 25,
    isPublished: true,
    createdAt: '2026-04-05T00:00:00.000Z',
    educatorId: 'edu_arjun',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Units 1-4',
        [
          ['Micro and Macro', [['Exam Pattern and Strategy', 7], ['Micro in 60 Minutes', 58], ['Macro in 60 Minutes', 60]]],
          ['Statistics and Mathematics', [['Probability Essentials', 21], ['Calculus for Economists', 25]]],
        ],
      ],
      [
        'Units 5-10',
        [
          ['International and Public Economics', [['Trade Theory Recap', 19], ['Public Finance Recap', 18]]],
          ['Indian Economy', [['Indian Economy Rapid Revision', 45], ['Mock Test Walkthrough', 35]]],
        ],
      ],
    ]),
  },
  {
    _id: 'course_hsst',
    courseTitle: 'Kerala PSC HSST Economics',
    courseDescription: description(
      'A complete companion for the HSST Economics exam',
      [
        'Written for Kerala PSC\'s Higher Secondary School Teacher exam. The course pairs economic thought with the Indian and Kerala economies.',
        'Notes follow the PSC question pattern, with an analysis of the last ten years of papers.',
      ],
      ['Classical to Keynesian thought', 'The Kerala Model of Development', 'Five Year Plans to NITI Aayog']
    ),
    courseThumbnail: assets.course_hsst_thumbnail,
    coursePrice: 2999,
    discount: 30,
    isPublished: true,
    createdAt: '2026-04-28T00:00:00.000Z',
    educatorId: 'edu_sanjay',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Economic Thought',
        [['Schools of Thought', [['Introduction to the HSST Syllabus', 6], ['Classical Economists', 22], ['Marx and the Critique', 20], ['The Keynesian Revolution', 24]]]],
      ],
      [
        'Kerala and Indian Economy',
        [
          ['Kerala', [['The Kerala Model of Development', 21], ['Remittances and the Gulf Economy', 18]]],
          ['Planning', [['Five Year Plans', 23], ['From Planning Commission to NITI Aayog', 17]]],
        ],
      ],
    ]),
  },
  {
    _id: 'course_econometrics',
    courseTitle: 'Econometrics from Scratch',
    courseDescription: description(
      'Learn regression the way researchers use it',
      [
        'Starts from simple regression and builds up to panel data, using NSSO and RBI datasets throughout.',
        'No prior statistics beyond school level needed. Every model is worked through in a spreadsheet first.',
      ],
      ['OLS, assumptions and diagnostics', 'Dummy variables and interaction terms', 'An introduction to panel data and fixed effects']
    ),
    courseThumbnail: assets.course_econometrics_thumbnail,
    coursePrice: 3499,
    discount: 0,
    isPublished: true,
    createdAt: '2026-06-10T00:00:00.000Z',
    educatorId: 'edu_fatima',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Regression Basics',
        [
          ['Simple Regression', [['Why Econometrics?', 9], ['Fitting a Line', 20], ['Interpreting Coefficients', 18]]],
          ['Multiple Regression', [['Adding Controls', 22], ['Omitted Variable Bias', 24]]],
        ],
      ],
      [
        'When OLS Breaks',
        [['Diagnostics', [['Heteroskedasticity', 21], ['Autocorrelation', 19], ['Multicollinearity', 15]]]],
      ],
    ]),
  },
  {
    _id: 'course_trade',
    courseTitle: 'International Trade and Finance',
    courseDescription: description(
      'Trade theory and open-economy macro for exams',
      [
        'Covers the international economics section shared by the IES, NET and university syllabi.',
        'Theory is paired with India\'s trade policy, from the 1991 reforms to current free trade agreements.',
      ],
      ['Ricardo, Heckscher-Ohlin and new trade theory', 'Balance of payments and exchange rate regimes', 'The WTO and India\'s trade agreements']
    ),
    courseThumbnail: assets.course_trade_thumbnail,
    coursePrice: 1999,
    discount: 10,
    isPublished: true,
    createdAt: '2026-08-01T00:00:00.000Z',
    educatorId: 'edu_meera',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Trade Theory',
        [['Classical and Modern', [['Why Countries Trade', 8], ['Comparative Advantage', 21], ['Heckscher-Ohlin', 24], ['New Trade Theory', 19]]]],
      ],
      ['International Finance', [['Open-Economy Macro', [['The Balance of Payments', 20], ['Exchange Rate Regimes', 22]]]]],
    ]),
  },
  // Drafts: one nearly ready, one only an outline, so the editor and the
  // publish rules have something to work against.
  {
    _id: 'course_monetary',
    courseTitle: 'Monetary Economics and RBI Policy',
    courseDescription: description(
      'How the RBI sets policy, and why',
      ['A deep dive into monetary transmission, inflation targeting and the Monetary Policy Committee.'],
      ['Money supply measures', 'Inflation targeting since 2016', 'Reading an MPC statement']
    ),
    courseThumbnail: assets.course_monetary_thumbnail,
    coursePrice: 2799,
    discount: 0,
    isPublished: false,
    createdAt: '2026-10-02T00:00:00.000Z',
    educatorId: 'edu_arjun',
    courseRatings: [],
    courseContent: buildContent([
      [
        'Foundations',
        [['Money', [['What Counts as Money', 14], ['Money Supply: M0 to M3', 19]]]],
      ],
    ]),
  },
  {
    _id: 'course_stats',
    courseTitle: 'Statistics for Economists',
    courseDescription: '<p>Outline only. Lessons are still being recorded.</p>',
    courseThumbnail: assets.course_stats_thumbnail,
    coursePrice: 1499,
    discount: 0,
    isPublished: false,
    createdAt: '2026-10-20T00:00:00.000Z',
    educatorId: 'edu_fatima',
    courseRatings: [],
    courseContent: [
      { moduleId: 'module1', moduleOrder: 1, moduleTitle: 'Descriptive Statistics', moduleContent: [] },
      { moduleId: 'module2', moduleOrder: 2, moduleTitle: 'Probability', moduleContent: [] },
    ],
  },
];

// ---- Video library --------------------------------------------------------

// Roughly 40-80 KB/s, plausible for a compressed lecture screen recording.
const fileSize = (seconds: number, frame: number) => Math.round(seconds * (40_000 + (frame % 5) * 10_000));
const ENGLISH: CaptionTrack[] = [{ language: 'en', label: 'English' }];
const ENGLISH_MALAYALAM: CaptionTrack[] = [...ENGLISH, { language: 'ml', label: 'Malayalam' }];

type VideoSeed = {
  name: string;
  minutes: number;
  status?: VideoStatus;
  chapters?: ChapterMarker[];
  captions?: CaptionTrack[];
};

// Videos are grouped by library; ids and dates follow the order below.
const LIBRARY_SEEDS: { _id: string; name: string; videos: VideoSeed[] }[] = [
  {
    _id: 'lib_micro',
    name: 'Microeconomics Lectures',
    videos: [
      {
        name: 'Utility and Preferences',
        minutes: 18,
        captions: ENGLISH,
        chapters: [
          { time: '0:00', label: 'Introduction' },
          { time: '3:40', label: 'Cardinal vs ordinal utility' },
          { time: '11:15', label: 'Worked example' },
        ],
      },
      { name: 'Indifference Curves and Budget Lines', minutes: 22, captions: ENGLISH },
      {
        name: 'Income and Substitution Effects',
        minutes: 25,
        chapters: [
          { time: '0:00', label: 'Recap' },
          { time: '6:30', label: 'Hicks decomposition' },
          { time: '15:00', label: 'Slutsky decomposition' },
          { time: '21:10', label: 'Giffen goods' },
        ],
      },
      { name: 'Production Functions', minutes: 20 },
      { name: 'Cost Curves in the Short and Long Run', minutes: 24, captions: ENGLISH },
      { name: 'Monopoly and Price Discrimination', minutes: 26 },
      { name: 'Oligopoly and Game Theory', minutes: 28, status: 'processing' },
    ],
  },
  {
    _id: 'lib_macro',
    name: 'Macroeconomics Lectures',
    videos: [
      { name: 'Measuring GDP', minutes: 18, captions: ENGLISH },
      { name: 'The Keynesian Cross', minutes: 22 },
      {
        name: 'Deriving IS and LM',
        minutes: 27,
        chapters: [
          { time: '0:00', label: 'Goods market' },
          { time: '12:20', label: 'Money market' },
          { time: '22:45', label: 'Equilibrium' },
        ],
      },
      { name: 'The Mundell-Fleming Model', minutes: 29 },
      { name: 'Solow and the Steady State', minutes: 26, captions: ENGLISH },
    ],
  },
  {
    _id: 'lib_kerala',
    name: 'HSST Kerala Economy',
    videos: [
      { name: 'The Kerala Model of Development', minutes: 21, captions: ENGLISH_MALAYALAM },
      { name: 'Remittances and the Gulf Economy', minutes: 18, captions: ENGLISH_MALAYALAM },
      { name: 'Five Year Plans', minutes: 23 },
      { name: 'From Planning Commission to NITI Aayog', minutes: 17, status: 'failed' },
    ],
  },
  {
    _id: 'lib_econometrics',
    name: 'Econometrics Raw Recordings',
    videos: [
      { name: 'Fitting a Line - take 2', minutes: 20 },
      { name: 'Omitted Variable Bias', minutes: 24 },
      { name: 'Heteroskedasticity', minutes: 21, status: 'processing' },
      { name: 'Autocorrelation (draft)', minutes: 19, status: 'uploading' },
    ],
  },
];

const videos: Video[] = [];
const libraries: Library[] = LIBRARY_SEEDS.map((lib) => {
  const ids = lib.videos.map((v) => {
    const n = videos.length + 1;
    const seconds = v.minutes * 60 + ((n * 37) % 60);
    const frame = n % 5;
    const status = v.status ?? 'ready';
    videos.push({
      _id: `vid_${String(n).padStart(2, '0')}`,
      videoId: `seed-video-${String(n).padStart(2, '0')}`,
      uploadedById: null,
      approval: 'approved',
      approvalNote: '',
      fileName: `${v.name}.mp4`,
      // Bunny reports no duration until it has processed the file.
      durationSeconds: status === 'ready' ? seconds : 0,
      fileSizeBytes: status === 'uploading' ? 0 : fileSize(seconds, frame),
      status,
      thumbnailFrame: frame,
      chapters: v.chapters ?? [],
      captions: v.captions ?? [],
      createdAt: new Date(Date.UTC(2026, 5, 1) + n * 3 * 86_400_000).toISOString(),
    });
    return videos[videos.length - 1]._id;
  });
  return { _id: lib._id, name: lib.name, videoIds: ids, createdAt: videos.find((v) => v._id === ids[0])!.createdAt };
});

// One library with nothing in it yet.
libraries.push({ _id: 'lib_empty', name: 'Guest Lectures', videoIds: [], createdAt: '2026-10-15T00:00:00.000Z' });

// ---- Testimonials ---------------------------------------------------------

// Ids and positions are assigned when seeding.
const testimonials: Omit<Testimonial, '_id' | 'position'>[] = [
  {
    name: 'Ananya Sharma',
    role: 'IES 2025, AIR 37',
    image: assets.profile_img_1,
    rating: 5,
    feedback: 'The micro and macro lectures followed the IES syllabus almost line for line. The past-paper answers after each chapter were the most useful part.',
  },
  {
    name: 'Rahul Verma',
    role: 'UPSC CSE 2025, Economics Optional',
    image: assets.profile_img_2,
    rating: 4,
    feedback: 'The Public Finance lectures tied theory to real budget data, which my other sources never did. It showed in my Mains answers.',
  },
  {
    name: 'Priya Nair',
    role: 'UGC NET Economics, JRF',
    image: assets.profile_img_3,
    rating: 4.5,
    feedback: 'The NET crash course is short and exam-focused. The practice sets were the closest thing to the real paper I found anywhere.',
  },
];

// ---- Students, payments, enrollments, progress ----------------------------

// Hand-written students, so the admin tables have readable names and every
// payment status. `[courseId, status, method]` per purchase.
type Purchase = [courseId: string, status: PaymentRecord['status'], method: PaymentRecord['method']];
const NAMED: { student: Omit<StudentRecord, 'joinedAt'>; joined: string; purchases: Purchase[] }[] = [
  { student: { _id: 'stu_ananya', name: 'Ananya Sharma', email: 'ananya.sharma@example.com', imageUrl: assets.profile_img_1 }, joined: '2026-03-04', purchases: [['course_ies', 'paid', 'card'], ['course_trade', 'paid', 'upi']] },
  { student: { _id: 'stu_rahul', name: 'Rahul Verma', email: 'rahul.verma@example.com', imageUrl: assets.profile_img_2 }, joined: '2026-03-20', purchases: [['course_upsc', 'paid', 'netbanking']] },
  { student: { _id: 'stu_priya', name: 'Priya Nair', email: 'priya.nair@example.com', imageUrl: assets.profile_img_3 }, joined: '2026-04-06', purchases: [['course_netset', 'paid', 'upi'], ['course_econometrics', 'paid', 'upi']] },
  { student: { _id: 'stu_richard', name: 'Richard Sanford', email: 'richard.sanford@example.com', imageUrl: assets.profile_img }, joined: '2026-04-12', purchases: [['course_ies', 'paid', 'card']] },
  { student: { _id: 'stu_alison', name: 'Alison Powell', email: 'alison.powell@example.com', imageUrl: assets.profile_img3 }, joined: '2026-05-02', purchases: [['course_netset', 'pending', 'netbanking']] },
  { student: { _id: 'stu_marcus', name: 'Marcus Lee', email: 'marcus.lee@example.com', imageUrl: assets.profile_img2 }, joined: '2026-05-19', purchases: [['course_hsst', 'failed', 'card'], ['course_hsst', 'paid', 'upi']] },
  { student: { _id: 'stu_diego', name: 'Diego Alvarez', email: 'diego.alvarez@example.com', imageUrl: assets.profile_img_3 }, joined: '2026-06-08', purchases: [['course_upsc', 'refunded', 'card']] },
  { student: { _id: 'stu_lakshmi', name: 'Lakshmi Menon', email: 'lakshmi.menon@example.com', imageUrl: assets.profile_img_1 }, joined: '2026-07-15', purchases: [['course_hsst', 'paid', 'upi'], ['course_ies', 'paid', 'upi']] },
  { student: { _id: 'stu_farhan', name: 'Farhan Qureshi', email: 'farhan.qureshi@example.com', imageUrl: assets.profile_img }, joined: '2026-09-01', purchases: [['course_econometrics', 'failed', 'netbanking']] },
  // Signed up, never bought anything.
  { student: { _id: 'stu_neha', name: 'Neha Kapoor', email: 'neha.kapoor@example.com', imageUrl: assets.profile_img2 }, joined: '2026-10-21', purchases: [] },
];

// Generated students, one paid enrollment each, so enrollment counts (and the
// homepage numbers computed from them) look like a live platform.
const GENERATED_PER_COURSE: Record<string, number> = { course_ies: 14, course_upsc: 9, course_netset: 18, course_hsst: 7, course_econometrics: 5, course_trade: 3 };
const FIRST_NAMES = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan', 'Sneha', 'Vikram', 'Isha', 'Arjun', 'Kavya', 'Nikhil', 'Pooja', 'Aditya', 'Sana'];
const LAST_NAMES = ['Gupta', 'Iyer', 'Reddy', 'Das', 'Joshi', 'Pillai', 'Khan', 'Bose', 'Patel', 'Thomas'];
const AVATARS = [assets.profile_img, assets.profile_img2, assets.profile_img3, assets.profile_img_1, assets.profile_img_2, assets.profile_img_3];
const METHODS = ['upi', 'card', 'netbanking'] as const;

// Spreads the generated sign-ups between March and October 2026.
const SPREAD_START = Date.UTC(2026, 2, 1);
const SPREAD_DAYS = 230;

const students: StudentRecord[] = NAMED.map((n) => ({ ...n.student, joinedAt: `${n.joined}T00:00:00.000Z` }));
const purchases: { studentId: string; courseId: string; status: PaymentRecord['status']; method: PaymentRecord['method']; at: string }[] = NAMED.flatMap((n) =>
  n.purchases.map(([courseId, status, method], i) => ({
    studentId: n.student._id,
    courseId,
    status,
    method,
    at: new Date(Date.parse(n.joined) + i * 9 * 86_400_000 + 3_600_000).toISOString(),
  }))
);

let g = 0;
for (const [courseId, count] of Object.entries(GENERATED_PER_COURSE)) {
  const courseStart = Date.parse(courses.find((c) => c._id === courseId)!.createdAt);
  for (let i = 0; i < count; i++, g++) {
    const first = FIRST_NAMES[g % FIRST_NAMES.length];
    const last = LAST_NAMES[(g * 7) % LAST_NAMES.length];
    // Never before the course existed.
    const at = new Date(Math.max(courseStart, SPREAD_START + ((g * 53) % SPREAD_DAYS) * 86_400_000) + 3_600_000).toISOString();
    const _id = `stu_gen_${String(g + 1).padStart(3, '0')}`;
    students.push({ _id, name: `${first} ${last}`, email: `${first}.${last}${g + 1}@example.com`.toLowerCase(), imageUrl: AVATARS[g % AVATARS.length], joinedAt: at });
    purchases.push({ studentId: _id, courseId, status: 'paid', method: METHODS[g % METHODS.length], at });
  }
}

// Amount is coursePrice net of discount, as checkout charges it. Only a
// paid payment comes with an enrollment (see src/server/access.ts).
const priceOf = (courseId: string) => {
  const c = courses.find((course) => course._id === courseId)!;
  return Math.round(c.coursePrice * (1 - c.discount / 100));
};
const payments: PaymentRecord[] = purchases.map((p, i) => ({
  _id: `pay_${String(i + 1).padStart(3, '0')}`,
  studentId: p.studentId,
  courseId: p.courseId,
  amount: priceOf(p.courseId),
  currency: 'INR',
  status: p.status,
  method: p.method,
  createdAt: p.at,
}));
const enrollments: EnrollmentRecord[] = purchases
  .filter((p) => p.status === 'paid')
  .map((p, i) => ({ _id: `enr_${String(i + 1).padStart(3, '0')}`, studentId: p.studentId, courseId: p.courseId, enrolledAt: p.at }));

// Progress varies from untouched to finished, so the "my courses" bars and
// the player's ticks have something to show.
const lessonIdsOf = (courseId: string) =>
  courses.find((c) => c._id === courseId)!.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent.map((l) => l.lessonId)));
const progress: ProgressRecord[] = enrollments.flatMap((e, i) => {
  const lessons = lessonIdsOf(e.courseId);
  const done = Math.round(lessons.length * [0, 0.15, 0.4, 0.75, 1][i % 5]);
  return done ? [{ _id: `prog_${String(i + 1).padStart(3, '0')}`, studentId: e.studentId, courseId: e.courseId, lessonCompleted: lessons.slice(0, done) }] : [];
});

// Ratings come from enrolled students, a fixed spread per course.
const RATINGS: Record<string, number[]> = {
  course_ies: [5, 5, 4, 5, 4, 5, 3, 5],
  course_upsc: [5, 4, 4, 3, 5],
  course_netset: [5, 5, 5, 4, 4, 5, 4],
  course_hsst: [4, 5, 4],
  course_econometrics: [5, 4],
  course_trade: [],
};
for (const course of courses) {
  const raters = enrollments.filter((e) => e.courseId === course._id);
  course.courseRatings = (RATINGS[course._id] ?? []).slice(0, raters.length).map((rating, i): CourseRating => ({ userId: raters[i].studentId, rating }));
}

// A short UGC NET Paper 1 practice set, so the mock test pages have something to show.
const mockTests = [
  {
    title: 'UGC NET Paper 1 – Practice Set 1',
    slug: 'ugc-net-paper-1-practice-set-1',
    description: 'Ten Paper 1 questions across teaching, research, reasoning, ICT, higher education and environment. A quick warm-up in the exam format.',
    instructions: ['Each question has four options and one correct answer.', 'Every correct answer gets 2 marks. There is no negative marking.'].join('\n'),
    durationMinutes: 20,
    sections: [{ id: 'paper-1', title: 'Paper 1', marksPerQuestion: 2, negativeMarks: 0 }],
    questions: [
      { text: 'The memory level of teaching is associated with which thinker?', options: ['Herbart', 'Morrison', 'Hunt', 'Bloom'], correctIndex: 0, explanation: 'Herbart gave the memory level, Morrison the understanding level and Hunt the reflective level.' },
      { text: 'The reflective level of teaching was proposed by:', options: ['Herbart', 'Morrison', 'Hunt', 'Skinner'], correctIndex: 2, explanation: "Hunt's reflective level is the highest of the three levels of teaching." },
      { text: 'Which of the following is a non-probability sampling method?', options: ['Simple random sampling', 'Stratified sampling', 'Snowball sampling', 'Cluster sampling'], correctIndex: 2, explanation: 'In snowball sampling, participants recruit further participants, so not every member of the population has a known chance of selection.' },
      { text: 'A hypothesis stating that there is no relationship between two variables is called:', options: ['An alternative hypothesis', 'A null hypothesis', 'A directional hypothesis', 'A research hypothesis'], correctIndex: 1, explanation: 'The null hypothesis (H0) states no effect or no relationship; research tries to reject it.' },
      { text: 'What comes next in the series?\n2, 6, 12, 20, 30, ?', options: ['40', '42', '44', '36'], correctIndex: 1, explanation: 'The terms are n(n + 1): 1×2, 2×3, 3×4, 4×5, 5×6, so the next is 6×7 = 42.' },
      { text: 'Statements: All roses are flowers. Some flowers fade quickly.\nWhich conclusion definitely follows?', options: ['All roses fade quickly', 'Some roses fade quickly', 'No rose fades quickly', 'None of the above follows definitely'], correctIndex: 3, explanation: 'The flowers that fade quickly may or may not include roses, so none of the conclusions is certain.' },
      { text: 'In computing, 1 kilobyte (KB) is conventionally equal to:', options: ['1000 bytes', '1024 bytes', '1012 bytes', '1048 bytes'], correctIndex: 1, explanation: 'Memory sizes use powers of two: 1 KB = 2¹⁰ = 1024 bytes.' },
      { text: 'Which protocol is used to send email from a client to a mail server?', options: ['SMTP', 'FTP', 'HTTP', 'POP3'], correctIndex: 0, explanation: 'SMTP sends mail; POP3 and IMAP are used to receive it.' },
      { text: 'The University Grants Commission became a statutory body through an Act of Parliament in:', options: ['1948', '1953', '1956', '1961'], correctIndex: 2, explanation: 'The UGC was inaugurated in 1953 and made a statutory body by the UGC Act, 1956.' },
      { text: 'The Paris Agreement aims to keep the rise in global average temperature well below:', options: ['1 °C above pre-industrial levels', '2 °C above pre-industrial levels', '3 °C above pre-industrial levels', '4 °C above pre-industrial levels'], correctIndex: 1, explanation: 'Its goal is well below 2 °C, while pursuing efforts to limit warming to 1.5 °C.' },
    ],
  },
];

export const seed = {
  courses,
  educators,
  students,
  enrollments,
  payments,
  videos,
  libraries,
  progress,
  testimonials,
  mockTests,
};
