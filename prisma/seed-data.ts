import { assets } from '@/assets/assets';
import type { Course, CourseRating, Lesson, Submodule, Module } from '@/features/courses/types';
import type { Enrollment, Payment } from '@/features/enrollments/types';
import type { Testimonial } from '@/features/home/types';
import type { Library, Video } from '@/features/library/types';
import type { Educator, Student } from '@/features/people/types';

// Demo data loaded by prisma/seed.ts. Normalized like the database: rows
// reference each other by id only.

type CourseRecord = Omit<Course, 'educator' | 'enrollmentCount'>;
type EducatorRecord = Omit<Educator, 'courseCount'>;
type StudentRecord = Omit<Student, 'enrollmentCount'>;
type EnrollmentRecord = Omit<Enrollment, 'student' | 'course' | 'paymentStatus'>;
type PaymentRecord = Omit<Payment, 'student' | 'course'>;
interface ProgressRecord {
  _id: string;
  studentId: string;
  courseId: string;
  lessonCompleted: string[];
}

// A single public-domain sample video used for every lesson so the
// YouTube player in CourseDetails / Player actually plays something.
const SAMPLE_VIDEO_ID = 'M7lc1UVf-VE';
const sampleLessonUrl = () => `https://youtu.be/${SAMPLE_VIDEO_ID}`;

// The founding instructor. In the old mock every sign-in resolved to this
// account; here it's an instructor who also owns a couple of enrollments.
const mockUser = {
  _id: 'user_001',
  name: 'Dr. Arjun Rao',
  email: 'arjun.rao@catolearning.com',
  imageUrl: assets.profile_img,
};

const externalEducatorA: EducatorRecord = {
  _id: 'edu_ext_01',
  name: 'Dr. Meera Iyer',
  email: 'meera.iyer@catolearning.com',
  imageUrl: assets.profile_img_2,
  bio: 'Public finance specialist with a decade of UPSC Mains evaluation experience.',
};
const externalEducatorB: EducatorRecord = {
  _id: 'edu_ext_02',
  name: 'Prof. Sanjay Kulkarni',
  email: 'sanjay.kulkarni@catolearning.com',
  imageUrl: assets.profile_img_3,
  bio: 'Former Kerala PSC HSST panel member, focused on development economics.',
};
const meAsEducator: EducatorRecord = {
  ...mockUser,
  bio: 'Founding instructor at CatoLearning, specializing in micro/macro theory for competitive exams.',
};

const educators: EducatorRecord[] = [meAsEducator, externalEducatorA, externalEducatorB];

const ratingsFor = (values: number[]): CourseRating[] => values.map((rating, i) => ({ userId: `student_${i}`, rating }));

// Course content is three levels deep: modules, each holding submodules,
// each holding lessons (the leaf level a video actually attaches to).
type LessonSeed = Pick<Lesson, 'lessonTitle' | 'lessonDuration'>;

const makeLesson = (lessonId: string, lessonOrder: number, overrides: LessonSeed): Lesson => ({
  lessonId,
  lessonOrder,
  lessonUrl: sampleLessonUrl(),
  isPreviewFree: lessonOrder === 1,
  ...overrides,
});

const makeSubmodule = (submoduleId: string, submoduleOrder: number, submoduleTitle: string, lessons: LessonSeed[]): Submodule => ({
  submoduleId,
  submoduleOrder,
  submoduleTitle,
  submoduleContent: lessons.map((lesson, i) => makeLesson(`${submoduleId}_lesson${i + 1}`, i + 1, lesson)),
});

// Every lesson lives inside a submodule — no lesson attaches straight to a
// module.
const makeModule = (
  moduleId: string,
  moduleOrder: number,
  moduleTitle: string,
  submodules: { submoduleTitle: string; lessons: LessonSeed[] }[]
): Module => ({
  moduleId,
  moduleOrder,
  moduleTitle,
  moduleContent: submodules.map((sub, i) => makeSubmodule(`${moduleId}_sub${i + 1}`, i + 1, sub.submoduleTitle, sub.lessons)),
});

const courses: CourseRecord[] = [
  {
    _id: 'course_ies',
    courseTitle: 'IES/ESE Economics Foundation Course',
    courseDescription: `
      <h2>Build a Rock-Solid Base for the Indian Economic Service Exam</h2>
      <p>This course takes you through the core micro and macroeconomic theory tested in the IES/ESE examination, with an emphasis on the analytical rigor the UPSC expects at this level.</p>
      <p>Every topic is mapped directly to the official IES syllabus, with worked examples and past-paper style questions woven into each lecture.</p>
      <ul>
        <li>Master consumer and producer theory from first principles</li>
        <li>Build a framework for national income and monetary economics</li>
        <li>Practice answer-writing techniques specific to the IES pattern</li>
      </ul>
    `,
    courseThumbnail: assets.course_ies_thumbnail,
    coursePrice: 2999,
    isPublished: true,
    discount: 20,
    createdAt: '2025-01-14T00:00:00.000Z',
    courseContent: [
      makeModule('module1', 1, 'Microeconomic Theory', [
        {
          submoduleTitle: 'Core Concepts',
          lessons: [
            { lessonTitle: 'Module Introduction', lessonDuration: 5 },
            { lessonTitle: 'Theory of Consumer Behaviour', lessonDuration: 18 },
            { lessonTitle: 'Theory of Production and Costs', lessonDuration: 22 },
          ],
        },
      ]),
      makeModule('module2', 2, 'Macroeconomic Theory', [
        {
          submoduleTitle: 'Foundations',
          lessons: [
            { lessonTitle: 'National Income Accounting', lessonDuration: 20 },
            { lessonTitle: 'Money, Banking and Inflation', lessonDuration: 24 },
          ],
        },
      ]),
    ],
    educatorId: meAsEducator._id,
    courseRatings: [...ratingsFor([5, 4, 5, 4, 5]), { userId: mockUser._id, rating: 5 }],
  },
  {
    _id: 'course_upsc',
    courseTitle: 'UPSC CSE Economics Optional',
    courseDescription: `
      <h2>Score High in the Economics Optional Paper</h2>
      <p>Designed for UPSC Civil Services Mains aspirants, this course covers the Indian Economy and Public Finance sections of the Economics optional with a strong focus on current policy context.</p>
      <p>You'll learn how to connect theory to real budget documents, Economic Survey data, and recent reforms — exactly what Mains answers need.</p>
      <ul>
        <li>Understand planning, reforms, and structural change in the Indian economy</li>
        <li>Analyse poverty, unemployment, and inequality using official data</li>
        <li>Learn fiscal policy and taxation the way Mains examiners expect</li>
      </ul>
    `,
    courseThumbnail: assets.course_upsc_thumbnail,
    coursePrice: 3499,
    isPublished: true,
    discount: 15,
    createdAt: '2025-02-03T00:00:00.000Z',
    courseContent: [
      makeModule('module1', 1, 'Indian Economy', [
        {
          submoduleTitle: 'Reforms & Development',
          lessons: [
            { lessonTitle: 'Planning and Economic Reforms', lessonDuration: 25 },
            { lessonTitle: 'Poverty, Unemployment and Inequality', lessonDuration: 20 },
          ],
        },
      ]),
      makeModule('module2', 2, 'Public Finance', [
        {
          submoduleTitle: 'Budget & Tax',
          lessons: [
            { lessonTitle: 'Union Budget and Fiscal Policy', lessonDuration: 22 },
            { lessonTitle: 'Taxation in India', lessonDuration: 18 },
          ],
        },
      ]),
    ],
    educatorId: externalEducatorA._id,
    courseRatings: ratingsFor([5, 3, 4, 4]),
  },
  {
    _id: 'course_netset',
    courseTitle: 'UGC NET/SET Economics (Paper 2)',
    courseDescription: `
      <h2>Clear NET/SET Economics with Confidence</h2>
      <p>A focused course covering the microeconomics and statistics sections that make up a large share of the UGC NET/SET Economics paper, built for aspiring assistant professors and researchers.</p>
      <p>Concepts are explained with the objective-question format of NET/SET in mind, backed by practice sets after every chapter.</p>
      <ul>
        <li>Revise demand-supply analysis and market structures thoroughly</li>
        <li>Get comfortable with probability, distributions, and index numbers</li>
        <li>Work through NET/SET-style objective questions chapter by chapter</li>
      </ul>
    `,
    courseThumbnail: assets.course_netset_thumbnail,
    coursePrice: 1999,
    isPublished: true,
    discount: 25,
    createdAt: '2025-03-11T00:00:00.000Z',
    courseContent: [
      makeModule('module1', 1, 'Microeconomics', [
        {
          submoduleTitle: 'Market Analysis',
          lessons: [
            { lessonTitle: 'Demand and Supply Analysis', lessonDuration: 16 },
            { lessonTitle: 'Market Structures', lessonDuration: 20 },
          ],
        },
      ]),
      makeModule('module2', 2, 'Statistics for Economics', [
        {
          submoduleTitle: 'Quantitative Tools',
          lessons: [
            { lessonTitle: 'Probability and Distributions', lessonDuration: 22 },
            { lessonTitle: 'Index Numbers and Time Series', lessonDuration: 18 },
          ],
        },
      ]),
    ],
    educatorId: meAsEducator._id,
    courseRatings: ratingsFor([4, 5, 5, 5, 4]),
  },
  {
    _id: 'course_hsst',
    courseTitle: 'HSST Economics — Kerala PSC Prep',
    courseDescription: `
      <h2>A Complete HSST Economics Companion</h2>
      <p>Built for Kerala PSC's Higher Secondary School Teacher (Economics) exam, this course pairs classical economic thought with a deep look at the Indian and Kerala economies — the two pillars of the HSST syllabus.</p>
      <p>Expect exam-oriented notes, previous-question analysis, and a structure that mirrors how the PSC actually sets papers.</p>
      <ul>
        <li>Trace the evolution of economic thought from classical to Keynesian ideas</li>
        <li>Understand the Kerala Model of Development in depth</li>
        <li>Connect Five Year Plans and NITI Aayog to current PSC-relevant questions</li>
      </ul>
    `,
    courseThumbnail: assets.course_hsst_thumbnail,
    coursePrice: 2499,
    isPublished: true,
    discount: 30,
    createdAt: '2025-04-22T00:00:00.000Z',
    courseContent: [
      makeModule('module1', 1, 'Economic Thought', [
        {
          submoduleTitle: 'Classical to Keynesian',
          lessons: [
            { lessonTitle: 'Classical and Neoclassical Economics', lessonDuration: 20 },
            { lessonTitle: 'Keynesian Economics', lessonDuration: 22 },
          ],
        },
      ]),
      makeModule('module2', 2, 'Indian and Kerala Economy', [
        {
          submoduleTitle: 'Development & Planning',
          lessons: [
            { lessonTitle: 'Kerala Model of Development', lessonDuration: 18 },
            { lessonTitle: 'Five Year Plans and NITI Aayog', lessonDuration: 20 },
          ],
        },
      ]),
    ],
    educatorId: externalEducatorB._id,
    courseRatings: ratingsFor([5, 4, 5]),
  },
];

// Video Library pool for the admin/instructor panels — videos are uploaded
// into a library first (see LibraryDetail), then a lesson in CourseForm
// picks one rather than uploading inline. Shape mirrors a lesson's
// `videoMeta` so a pool entry can be snapshotted straight onto a lesson's
// `bunnyVideo`.
const poolVideoDefaults = {
  status: 'ready' as const,
  signedPlayback: { enabled: false, expiresInMinutes: 60 },
  chapters: [],
  captions: [],
};

// Roughly 40-80 KB/s depending on thumbnailFrame (standing in for bitrate
// variety) — plausible for a compressed lecture screen-recording, so mock
// libraries show a realistic spread of file sizes rather than one flat rate.
const mockFileSizeBytes = (durationSeconds: number, thumbnailFrame = 0) => Math.round(durationSeconds * (40_000 + thumbnailFrame * 10_000));

// Bulk-generated pool videos purely to exercise the Video Pool panel at
// realistic volume (search, grid, scroll, collapse) — titles aren't meant
// to be individually meaningful, just varied enough to search against.
const BULK_VIDEO_TOPICS = [
  'Demand and Supply Analysis',
  'Elasticity of Demand',
  'Market Equilibrium',
  'Consumer Surplus',
  'Producer Surplus',
  'Perfect Competition',
  'Monopoly Pricing',
  'Oligopoly Strategy',
  'Game Theory Basics',
  'Public Goods and Externalities',
  'Cost Curves Explained',
  'Marginal Utility',
  'Indifference Curves',
  'Budget Constraints',
  'Income and Substitution Effects',
  'Inflation and Prices',
  'Monetary Policy Tools',
  'Fiscal Policy Basics',
  'GDP Measurement',
  'Unemployment Types',
  'Business Cycles',
  'Exchange Rate Systems',
  'Balance of Payments',
  'International Trade Theory',
  'Comparative Advantage',
  'Tariffs and Quotas',
  'Economic Growth Models',
  'Development Economics',
  'Behavioural Economics',
  'Welfare Economics',
];

const bulkVideos: Video[] = Array.from({ length: 100 }, (_, i) => {
  const topic = BULK_VIDEO_TOPICS[i % BULK_VIDEO_TOPICS.length];
  const part = Math.floor(i / BULK_VIDEO_TOPICS.length) + 1;
  return {
    _id: `vid_pool_bulk_${String(i + 1).padStart(3, '0')}`,
    educatorId: mockUser._id,
    fileName: `${topic}${part > 1 ? ` — Part ${part}` : ''}.mp4`,
    videoId: `seed-vid-bulk-${i + 1}`,
    durationSeconds: 480 + ((i * 173) % 2100),
    thumbnailFrame: i % 5,
    fileSizeBytes: mockFileSizeBytes(480 + ((i * 173) % 2100), i % 5),
    createdAt: '2025-07-13T00:00:00.000Z',
    ...poolVideoDefaults,
  };
});

const videos: Video[] = [
  {
    _id: 'vid_pool_01',
    educatorId: mockUser._id,
    fileName: 'Theory of Consumer Behaviour.mp4',
    videoId: 'seed-vid-01',
    durationSeconds: 1080,
    thumbnailFrame: 0,
    fileSizeBytes: mockFileSizeBytes(1080, 0),
    createdAt: '2025-07-10T00:00:00.000Z',
    ...poolVideoDefaults,
  },
  {
    _id: 'vid_pool_02',
    educatorId: mockUser._id,
    fileName: 'Theory of Production and Costs.mp4',
    videoId: 'seed-vid-02',
    durationSeconds: 1320,
    thumbnailFrame: 1,
    fileSizeBytes: mockFileSizeBytes(1320, 1),
    createdAt: '2025-07-11T00:00:00.000Z',
    ...poolVideoDefaults,
  },
  {
    _id: 'vid_pool_03',
    educatorId: mockUser._id,
    fileName: 'National Income Accounting.mp4',
    videoId: 'seed-vid-03',
    durationSeconds: 1200,
    thumbnailFrame: 2,
    fileSizeBytes: mockFileSizeBytes(1200, 2),
    createdAt: '2025-07-12T00:00:00.000Z',
    ...poolVideoDefaults,
  },
  ...bulkVideos,
];

// One library grouping a couple of the pool videos above (plus the bulk
// batch) — "Import library" on a submodule turns each video here into a
// lesson, in order.
const libraries: Library[] = [
  {
    _id: 'lib_micro_01',
    educatorId: mockUser._id,
    name: 'Microeconomic Theory',
    videoIds: ['vid_pool_01', 'vid_pool_02', ...bulkVideos.map((v) => v._id)],
    createdAt: '2025-07-12T00:00:00.000Z',
  },
];

const testimonials: Testimonial[] = [
  {
    name: 'Ananya Sharma',
    role: 'IES 2024, AIR 37',
    image: assets.profile_img_1,
    rating: 5,
    feedback: "CatoLearning's economics courses gave me exactly the structure I needed — the microeconomics and macro theory lectures matched the IES syllabus almost line for line.",
  },
  {
    name: 'Rahul Verma',
    role: 'UPSC CSE 2023, Economics Optional',
    image: assets.profile_img_2,
    rating: 4,
    feedback: 'The Indian Economy and Public Finance modules connected theory to real budget data in a way my other sources never did. It made a visible difference in my Mains answers.',
  },
  {
    name: 'Priya Nair',
    role: 'UGC NET Economics Qualified',
    image: assets.profile_img_3,
    rating: 4.5,
    feedback: 'The NET/SET course is compact and exam-focused — no wasted time. The practice questions after every chapter were the closest thing to the real paper I found anywhere.',
  },
];

// Hand-written students, each with one enrollment + payment below, so the
// admin tables show a readable spread of names and payment statuses.
// mockUser's own enrollments below attach to their instructor account.
const namedStudents: StudentRecord[] = [
  { _id: 'stu_richard', name: 'Richard Sanford', email: 'richard.sanford@example.com', imageUrl: assets.profile_img, joinedAt: '2025-06-02T00:00:00.000Z' },
  { _id: 'stu_enrique', name: 'Enrique Murphy', email: 'enrique.murphy@example.com', imageUrl: assets.profile_img2, joinedAt: '2025-06-05T00:00:00.000Z' },
  { _id: 'stu_alison', name: 'Alison Powell', email: 'alison.powell@example.com', imageUrl: assets.profile_img3, joinedAt: '2025-06-09T00:00:00.000Z' },
  { _id: 'stu_marcus', name: 'Marcus Lee', email: 'marcus.lee@example.com', imageUrl: assets.profile_img_1, joinedAt: '2025-06-14T00:00:00.000Z' },
  { _id: 'stu_priya', name: 'Priya Nair', email: 'priya.nair@example.com', imageUrl: assets.profile_img_2, joinedAt: '2025-06-20T00:00:00.000Z' },
  { _id: 'stu_diego', name: 'Diego Alvarez', email: 'diego.alvarez@example.com', imageUrl: assets.profile_img_3, joinedAt: '2025-07-01T00:00:00.000Z' },
  { _id: 'stu_ananya', name: 'Ananya Sharma', email: 'ananya.sharma@example.com', imageUrl: assets.profile_img_1, joinedAt: '2025-05-10T00:00:00.000Z' },
  { _id: 'stu_rahul', name: 'Rahul Verma', email: 'rahul.verma@example.com', imageUrl: assets.profile_img_2, joinedAt: '2025-05-15T00:00:00.000Z' },
];

const namedEnrollments: EnrollmentRecord[] = [
  { _id: 'enr_me_01', studentId: mockUser._id, courseId: 'course_ies', enrolledAt: '2025-04-20T00:00:00.000Z' },
  { _id: 'enr_me_02', studentId: mockUser._id, courseId: 'course_hsst', enrolledAt: '2025-04-28T00:00:00.000Z' },
  { _id: 'enr_001', studentId: 'stu_richard', courseId: 'course_ies', enrolledAt: '2025-06-02T00:00:00.000Z' },
  { _id: 'enr_002', studentId: 'stu_enrique', courseId: 'course_ies', enrolledAt: '2025-06-05T00:00:00.000Z' },
  { _id: 'enr_003', studentId: 'stu_alison', courseId: 'course_netset', enrolledAt: '2025-06-09T00:00:00.000Z' },
  { _id: 'enr_004', studentId: 'stu_marcus', courseId: 'course_netset', enrolledAt: '2025-06-14T00:00:00.000Z' },
  { _id: 'enr_005', studentId: 'stu_priya', courseId: 'course_ies', enrolledAt: '2025-06-20T00:00:00.000Z' },
  { _id: 'enr_006', studentId: 'stu_diego', courseId: 'course_netset', enrolledAt: '2025-07-01T00:00:00.000Z' },
  { _id: 'enr_007', studentId: 'stu_ananya', courseId: 'course_upsc', enrolledAt: '2025-05-10T00:00:00.000Z' },
  { _id: 'enr_008', studentId: 'stu_rahul', courseId: 'course_hsst', enrolledAt: '2025-05-15T00:00:00.000Z' },
];

// Amount is coursePrice net of discount.
const namedPayments: PaymentRecord[] = [
  { _id: 'pay_me_01', studentId: mockUser._id, courseId: 'course_ies', amount: 2399, currency: 'INR', status: 'paid', method: 'card', createdAt: '2025-04-20T00:00:00.000Z' },
  { _id: 'pay_me_02', studentId: mockUser._id, courseId: 'course_hsst', amount: 1749, currency: 'INR', status: 'paid', method: 'upi', createdAt: '2025-04-28T00:00:00.000Z' },
  { _id: 'pay_001', studentId: 'stu_richard', courseId: 'course_ies', amount: 2399, currency: 'INR', status: 'paid', method: 'card', createdAt: '2025-06-02T00:00:00.000Z' },
  { _id: 'pay_002', studentId: 'stu_enrique', courseId: 'course_ies', amount: 2399, currency: 'INR', status: 'paid', method: 'upi', createdAt: '2025-06-05T00:00:00.000Z' },
  { _id: 'pay_003', studentId: 'stu_alison', courseId: 'course_netset', amount: 1499, currency: 'INR', status: 'paid', method: 'card', createdAt: '2025-06-09T00:00:00.000Z' },
  { _id: 'pay_004', studentId: 'stu_marcus', courseId: 'course_netset', amount: 1499, currency: 'INR', status: 'pending', method: 'netbanking', createdAt: '2025-06-14T00:00:00.000Z' },
  { _id: 'pay_005', studentId: 'stu_priya', courseId: 'course_ies', amount: 2399, currency: 'INR', status: 'paid', method: 'upi', createdAt: '2025-06-20T00:00:00.000Z' },
  { _id: 'pay_006', studentId: 'stu_diego', courseId: 'course_netset', amount: 1499, currency: 'INR', status: 'refunded', method: 'card', createdAt: '2025-07-01T00:00:00.000Z' },
  { _id: 'pay_007', studentId: 'stu_ananya', courseId: 'course_upsc', amount: 2974, currency: 'INR', status: 'paid', method: 'card', createdAt: '2025-05-10T00:00:00.000Z' },
  { _id: 'pay_008', studentId: 'stu_rahul', courseId: 'course_hsst', amount: 1749, currency: 'INR', status: 'failed', method: 'upi', createdAt: '2025-05-15T00:00:00.000Z' },
];

// Enough generated students per course that enrollment counts (which the
// homepage's social-proof numbers are computed from) look like a live
// platform: course_ies 42, course_upsc 28, course_netset 65, course_hsst 19
// in total, including the named enrollments above.
const TARGET_ENROLLMENTS: Record<string, number> = { course_ies: 42, course_upsc: 28, course_netset: 65, course_hsst: 19 };
const FIRST_NAMES = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan', 'Sneha', 'Vikram', 'Isha', 'Arjun', 'Kavya', 'Nikhil', 'Pooja'];
const LAST_NAMES = ['Menon', 'Gupta', 'Iyer', 'Reddy', 'Das', 'Joshi', 'Pillai', 'Khan', 'Bose', 'Nair', 'Patel'];
const AVATARS = [assets.profile_img, assets.profile_img2, assets.profile_img3, assets.profile_img_1, assets.profile_img_2, assets.profile_img_3];

const generated = { students: [] as StudentRecord[], enrollments: [] as EnrollmentRecord[], payments: [] as PaymentRecord[] };
Object.entries(TARGET_ENROLLMENTS).forEach(([courseId, target]) => {
  const course = courses.find((c) => c._id === courseId)!;
  const amount = Math.round(course.coursePrice * (1 - course.discount / 100));
  const existing = namedEnrollments.filter((e) => e.courseId === courseId).length;
  for (let i = 0; i < target - existing; i++) {
    const n = generated.students.length;
    const first = FIRST_NAMES[n % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor(n / FIRST_NAMES.length) % LAST_NAMES.length];
    const date = new Date(Date.UTC(2025, 2, 1) + n * 86_400_000).toISOString();
    const studentId = `stu_gen_${String(n + 1).padStart(3, '0')}`;
    generated.students.push({ _id: studentId, name: `${first} ${last}`, email: `${first}.${last}${n + 1}@example.com`.toLowerCase(), imageUrl: AVATARS[n % AVATARS.length], joinedAt: date });
    generated.enrollments.push({ _id: `enr_gen_${n + 1}`, studentId, courseId, enrolledAt: date });
    generated.payments.push({ _id: `pay_gen_${n + 1}`, studentId, courseId, amount, currency: 'INR', status: 'paid', method: (['card', 'upi', 'netbanking'] as const)[n % 3], createdAt: date });
  }
});

// Watch progress for mockUser.
const progress: ProgressRecord[] = [
  { _id: 'prog_me_ies', studentId: mockUser._id, courseId: 'course_ies', lessonCompleted: ['module1_sub1_lesson1'] },
];

export const seed = {
  courses,
  educators,
  students: [...namedStudents, ...generated.students],
  enrollments: [...namedEnrollments, ...generated.enrollments],
  payments: [...namedPayments, ...generated.payments],
  videos,
  libraries,
  progress,
  testimonials,
};
