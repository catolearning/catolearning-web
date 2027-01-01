import 'server-only';
import { COURSE_PAGES, isContentAdmin } from './permissions';
import { cleanPermissions } from '@/shared/permissions';
import { coursesGrantedBy } from './bundles';
import { activeEnrollment } from './validity';
import { ApiError } from '@/api/errors';
import { assets } from '@/assets/assets';
import type { Bundle, Course, CourseOutline, Lesson, ListedCourse, Module } from '@/features/courses/types';
import type { Enrollment, Payment, PaymentMethod, PaymentStatus } from '@/features/enrollments/types';
import type { CaptionTrack, ChapterMarker, Library, Video } from '@/features/library/types';
import type { Announcement, HomeVideo, Testimonial } from '@/features/home/types';
import type { Campaign, CampaignStats, Coupon } from '@/features/marketing/types';
import type { BinEntry, BinKind } from '@/features/bin/types';
import type { FileCollection, LibraryFile } from '@/features/files/types';
import type { AdminAttempt, AdminQuestion, AttemptDetail, AttemptSummary, ExamQuestion, LeaderboardEntry, MockTestSummary, ReviewQuestion, SeriesContentInput, SeriesLiveEntry, SeriesSection, TestSeries, LiveTest, LiveSeries, ImagePosition } from '@/features/tests/types';
import type { MaterialModule, StudyMaterial } from '@/features/materials/types';
import type { LogEntry } from '@/features/logs/types';
import type { ActivityChange, ActivityEntry } from '@/features/activity/types';
import type { Admin, College, Educator, Student, StaffRole } from '@/features/people/types';
import type { PersonSummary } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { embedUrl } from './bunny';
import type { Caller } from './guard';
import { idList, prisma } from './db';
import { cachedMockTest } from './mockTestCache';
import { liveEndOf, liveRankings, type SeriesLiveRow } from './liveTests';
import { answerMap, optionList, orderQuestions, percentileOf, rankings, sectionList, sectionScoreList, testComparison, timeTaken, totalMarks, type RankedAttempt } from './mockTests';
import { otherPhonesOf } from './phones';

// Database rows -> the response shapes in each feature's types.ts. Each
// `*Include` is the Prisma include its serializer needs.

type UserRow = { id: string; name: string | null; email: string; image: string | null };

/** Accounts without a photo (e.g. added by an admin) get the default avatar. */
// Older records saved the sample face as their photo; they count as having none.
const PLACEHOLDER_IMAGES = new Set([assets.profile_img, assets.default_avatar]);
export const hasOwnImage = (image: string | null | undefined): image is string => Boolean(image) && !PLACEHOLDER_IMAGES.has(image!);
export const avatarOf = (image: string | null | undefined) => (hasOwnImage(image) ? image : assets.default_avatar);

export const person = (user: Pick<UserRow, 'id' | 'name' | 'image'> | null): PersonSummary | null =>
  user ? { _id: user.id, name: user.name ?? '', imageUrl: avatarOf(user.image) } : null;

const user = (row: UserRow) => ({ _id: row.id, name: row.name ?? '', email: row.email, imageUrl: avatarOf(row.image) });

const courseSummary = (course: { id: string; courseTitle: string } | null) => (course ? { _id: course.id, courseTitle: course.courseTitle } : null);

// ---- Courses --------------------------------------------------------------

export const courseInclude = {
  educator: true,
  coEducators: { include: { educator: true }, orderBy: { position: 'asc' } },
  ratings: true,
  _count: { select: { enrollments: true } },
} satisfies Prisma.CourseInclude;

type CourseRow = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

/** Notes once attached to lessons (`attachments`, before study materials) are never sent. */
function withoutNotes(lesson: Lesson): Lesson {
  const copy: Lesson & { attachments?: unknown } = { ...lesson };
  delete copy.attachments;
  return copy;
}

// Playback URLs are built per request: Bunny lessons get a fresh signed
// embed URL, and paid lessons only reach callers who can watch the course —
// everyone else sees free previews only (none before a course launches).
function withLessonUrls(content: Module[], canWatch: boolean, previewsOpen: boolean): Module[] {
  const locked = (lesson: Lesson) => !canWatch && !(previewsOpen && lesson.isPreviewFree);
  const lessonUrl = (lesson: Lesson) => {
    const video = lesson.videoMeta;
    if (!video?.videoId) return lesson.lessonUrl;
    try {
      return embedUrl(video.videoId);
    } catch (error) {
      // No token key: unplayable, not a failed page.
      console.error(error);
      return null;
    }
  };
  return content.map((mod) => ({
    ...mod,
    moduleContent: mod.moduleContent.map((sub) => ({
      ...sub,
      // Locked lessons also lose videoMeta: its Bunny GUID is all an
      // unsigned embed link needs if token auth is ever off in Bunny.
      submoduleContent: sub.submoduleContent.map(withoutNotes).map((lesson) =>
        locked(lesson) ? { ...lesson, videoMeta: undefined, lessonUrl: null } : { ...lesson, lessonUrl: lessonUrl(lesson) }
      ),
    })),
  }));
}

const reviewOf = (row: CourseRow) => ({
  status: (['submitted', 'returned'].includes(row.review) ? row.review : 'none') as 'none' | 'submitted' | 'returned',
  note: row.reviewNote,
  at: row.reviewAt?.toISOString() ?? null,
  hasPendingEdit: row.pendingEdit != null,
});

/** How much a course holds, counted from its lessons (the same counts the cards used to work out in the browser). */
export function outlineOf(content: Module[], withTitles = false): CourseOutline {
  const lessons = content.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
  return {
    lessons: lessons.length,
    sections: content.length,
    minutes: lessons.reduce((total, l) => total + l.lessonDuration, 0),
    hasPreview: lessons.some((l) => l.isPreviewFree),
    ...(withTitles && { lessonTitles: lessons.map((l) => l.lessonTitle) }),
  };
}

/**
 * A course for lists (GET /api/courses): no lessons, so no signed player links to build and no
 * enrollment lookup, and the educators without their bios. `withTitles`: the lesson titles, for search.
 */
export const toListedCourse = (row: CourseRow, withReview: boolean, withTitles = false): ListedCourse => ({
  _id: row.id,
  courseTitle: row.courseTitle,
  slug: row.slug,
  courseDescription: row.courseDescription,
  courseThumbnail: row.courseThumbnail,
  coursePrice: row.coursePrice,
  discount: row.discount,
  validityMonths: row.validityMonths,
  isPublished: row.isPublished,
  isComingSoon: row.isComingSoon,
  educatorId: row.educatorId,
  educator: row.educator ? person(row.educator)! : null,
  coEducators: row.coEducators.map((c) => person(c.educator)!),
  outline: outlineOf(row.courseContent as unknown as Module[], withTitles),
  courseRatings: row.ratings.map((r) => ({ userId: r.userId, rating: r.rating })),
  enrollmentCount: row._count.enrollments,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  ...(withReview && { review: reviewOf(row) }),
});

/** `withReview`: for admins (and the course's educator), where an educator's submission stands. */
export const toCourse = (row: CourseRow, canWatch: boolean, withReview = false): Course => ({
  _id: row.id,
  courseTitle: row.courseTitle,
  slug: row.slug,
  courseDescription: row.courseDescription,
  courseThumbnail: row.courseThumbnail,
  coursePrice: row.coursePrice,
  discount: row.discount,
  validityMonths: row.validityMonths,
  isPublished: row.isPublished,
  isComingSoon: row.isComingSoon,
  educatorId: row.educatorId,
  educator: row.educator ? { ...person(row.educator)!, bio: row.educator.bio || undefined } : null,
  coEducators: row.coEducators.map((c) => ({ ...person(c.educator)!, bio: c.educator.bio || undefined })),
  courseContent: withLessonUrls(row.courseContent as unknown as Module[], canWatch, row.isPublished),
  outline: outlineOf(row.courseContent as unknown as Module[]),
  courseRatings: row.ratings.map((r) => ({ userId: r.userId, rating: r.rating })),
  enrollmentCount: row._count.enrollments,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  ...(withReview && { review: reviewOf(row) }),
});

/** Ids of the given courses the caller may watch in full. */
export async function watchableCourseIds(caller: Caller | null, courses: { id: string }[]): Promise<Set<string>> {
  if (!caller) return new Set();
  // Watching every lesson (videos and PDFs) without buying: full admins and course staff only.
  if (isContentAdmin(caller, COURSE_PAGES)) return new Set(courses.map((c) => c.id));
  // An educator watches (and reads the notes of) their own courses, to check them.
  if (caller.role === 'educator' && caller.educatorId) {
    const own = await prisma.course.findMany({
      where: { id: { in: courses.map((c) => c.id) }, OR: [{ educatorId: caller.educatorId }, { coEducators: { some: { educatorId: caller.educatorId } } }] },
      select: { id: true },
    });
    return new Set(own.map((c) => c.id));
  }
  const enrolled = await prisma.enrollment.findMany({
    // An enrollment whose validity has ended opens nothing until it's renewed.
    where: { studentId: caller.id, courseId: { in: courses.map((c) => c.id) }, ...activeEnrollment() },
    select: { courseId: true },
  });
  return new Set(enrolled.map((e) => e.courseId));
}

export async function toCourses(rows: CourseRow[], caller: Caller | null): Promise<Course[]> {
  const watchable = await watchableCourseIds(caller, rows);
  const withReview = isContentAdmin(caller, COURSE_PAGES);
  return rows.map((row) => toCourse(row, watchable.has(row.id), withReview));
}

// ---- People ---------------------------------------------------------------

export const educatorInclude = {
  _count: { select: { courses: true } },
  account: { select: { email: true, _count: { select: { accounts: true } } } },
} satisfies Prisma.EducatorInclude;
export const studentInclude = { _count: { select: { enrollments: true } }, college: { select: { id: true, name: true } } } satisfies Prisma.UserInclude;
export const collegeInclude = { _count: { select: { students: true } } } satisfies Prisma.CollegeInclude;

export const toEducator = (row: Prisma.EducatorGetPayload<{ include: typeof educatorInclude }>): Educator => ({
  _id: row.id,
  name: row.name,
  imageUrl: avatarOf(row.image),
  bio: row.bio ?? undefined,
  courseCount: row._count.courses,
  // Who signs in as this educator, and whether they have yet (an admin may have typed the email ahead).
  account: row.account ? { email: row.account.email, hasSignedIn: row.account._count.accounts > 0 } : null,
  abilities: { canCreateCollections: row.canCreateCollections, canUpload: row.canUpload, canEditOwnUploads: row.canEditOwnUploads, uploadsNeedApproval: row.uploadsNeedApproval },
});


export const adminInclude = { _count: { select: { accounts: true } }, staffRole: { select: { id: true, name: true } } } satisfies Prisma.UserInclude;

export const toAdmin = (row: Prisma.UserGetPayload<{ include: typeof adminInclude }>, caller: Caller, configEmails: string[]): Admin => ({
  ...user(row),
  joinedAt: row.createdAt.toISOString(),
  fromServerConfig: configEmails.includes(row.email.toLowerCase()),
  isYou: row.id === caller.id,
  hasSignedIn: row._count.accounts > 0,
  // People in ADMIN_EMAILS are always full admins, whatever their row says.
  staffRole: row.staffRole && !configEmails.includes(row.email.toLowerCase()) ? { _id: row.staffRole.id, name: row.staffRole.name } : null,
});

export const toStaffRole = (row: Prisma.StaffRoleGetPayload<{ include: { _count: { select: { users: true } } } }>): StaffRole => ({
  _id: row.id,
  name: row.name,
  description: row.description,
  permissions: cleanPermissions(row.permissions),
  memberCount: row._count.users,
});

export const toStudent = (row: Prisma.UserGetPayload<{ include: typeof studentInclude }>): Student => ({
  ...user(row),
  joinedAt: row.createdAt.toISOString(),
  enrollmentCount: row._count.enrollments,
  college: row.college ? { _id: row.college.id, name: row.college.name } : null,
  collegeJoinedAt: row.collegeJoinedAt?.toISOString() ?? null,
  phone: row.phone,
  otherPhones: otherPhonesOf(row.otherPhones),
});

export const toCollege = (row: Prisma.CollegeGetPayload<{ include: typeof collegeInclude }>): College => ({
  _id: row.id,
  name: row.name,
  place: row.place,
  code: row.code,
  isOpen: row.isOpen,
  studentCount: row._count.students,
  createdAt: row.createdAt.toISOString(),
});

// ---- Enrollments & payments ----------------------------------------------

export const enrollmentInclude = { student: true, course: { select: { id: true, courseTitle: true } } } satisfies Prisma.EnrollmentInclude;
type EnrollmentRow = Prisma.EnrollmentGetPayload<{ include: typeof enrollmentInclude }>;

// Joins each enrollment to the latest payment that covers the same student +
// course: one for the course itself, or for a bundle that included it.
export async function toEnrollments(rows: EnrollmentRow[]): Promise<Enrollment[]> {
  const studentIds = [...new Set(rows.map((e) => e.studentId))];
  // These students' course and bundle payments, a few hundred students per query (one condition per
  // enrollment would pass SQLite's limit on query parameters once there are many), matched below.
  const wanted = new Set(rows.map((e) => `${e.studentId}:${e.courseId}`));
  const payments = [];
  for (let i = 0; i < studentIds.length; i += 500) {
    const batch = await prisma.payment.findMany({
      where: { studentId: { in: studentIds.slice(i, i + 500) }, OR: [{ courseId: { not: null } }, { bundleId: { not: null } }] },
      orderBy: { createdAt: 'asc' },
      select: { id: true, studentId: true, courseId: true, bundleId: true, bundleCourseIds: true, status: true, amount: true, method: true, createdAt: true },
    });
    payments.push(...batch.filter((p) => p.bundleId || wanted.has(`${p.studentId}:${p.courseId}`)));
  }
  // Oldest first across batches, so the latest payment for a course wins below.
  payments.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const statusOf = new Map<string, PaymentStatus>();
  const directOf = new Map<string, { _id: string; amount: number; method: PaymentMethod }>();
  for (const p of payments) {
    for (const courseId of coursesGrantedBy(p)) statusOf.set(`${p.studentId}:${courseId}`, p.status as PaymentStatus);
    if (p.courseId) directOf.set(`${p.studentId}:${p.courseId}`, { _id: p.id, amount: p.amount, method: p.method });
  }
  return rows.map((row) => ({
    _id: row.id,
    studentId: row.studentId,
    courseId: row.courseId,
    enrolledAt: row.enrolledAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    student: person(row.student),
    studentPhones: { phone: row.student.phone, otherPhones: otherPhonesOf(row.student.otherPhones) },
    course: courseSummary(row.course),
    paymentStatus: statusOf.get(`${row.studentId}:${row.courseId}`) ?? null,
    kind: 'course' as const,
    payment: directOf.get(`${row.studentId}:${row.courseId}`) ?? null,
  }));
}

/** A test series "enrollment" is its paid payment; the id is prefixed so the routes can tell. */
export const seriesEnrollmentId = (paymentId: string) => `series_${paymentId}`;
export const seriesEnrollmentInclude = { student: true, testSeries: { select: { id: true, title: true } } } satisfies Prisma.PaymentInclude;

export const toSeriesEnrollment = (row: Prisma.PaymentGetPayload<{ include: typeof seriesEnrollmentInclude }>): Enrollment => ({
  _id: seriesEnrollmentId(row.id),
  studentId: row.studentId ?? '',
  courseId: '',
  enrolledAt: row.createdAt.toISOString(),
  expiresAt: null,
  student: person(row.student),
  studentPhones: { phone: row.student?.phone ?? null, otherPhones: otherPhonesOf(row.student?.otherPhones) },
  course: null,
  paymentStatus: row.status as PaymentStatus,
  kind: 'testSeries',
  testSeriesId: row.testSeriesId ?? '',
  testSeries: row.testSeries ? { _id: row.testSeries.id, title: row.testSeries.title } : null,
  payment: { _id: row.id, amount: row.amount, method: row.method },
});

export const toEnrollment = async (row: EnrollmentRow) => (await toEnrollments([row]))[0];

export const paymentInclude = {
  ...enrollmentInclude,
  bundle: { select: { id: true, title: true } },
  testSeries: { select: { id: true, title: true } },
  liveSeries: { select: { id: true, title: true } },
  studyMaterial: { select: { id: true, title: true } },
} satisfies Prisma.PaymentInclude;

export const toPayment = (row: Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>): Payment => ({
  _id: row.id,
  studentId: row.studentId ?? '',
  courseId: row.courseId ?? '',
  amount: row.amount,
  currency: 'INR',
  status: row.status,
  method: row.method,
  razorpayPaymentId: row.razorpayPaymentId,
  payerContact: row.payerContact,
  payerEmail: row.payerEmail,
  paymentDetail: row.paymentDetail,
  listPrice: row.listPrice,
  couponCode: row.couponCode,
  createdAt: row.createdAt.toISOString(),
  student: person(row.student),
  course: courseSummary(row.course),
  bundleId: row.bundleId,
  bundle: row.bundle ? { _id: row.bundle.id, title: row.bundle.title } : null,
  testSeriesId: row.testSeriesId,
  testSeries: row.testSeries ? { _id: row.testSeries.id, title: row.testSeries.title } : null,
  liveSeriesId: row.liveSeriesId,
  liveSeries: row.liveSeries ? { _id: row.liveSeries.id, title: row.liveSeries.title } : null,
  studyMaterialId: row.studyMaterialId,
  studyMaterial: row.studyMaterial ? { _id: row.studyMaterial.id, title: row.studyMaterial.title } : null,
});

// uses and revenue come from paid payments (see couponStats in the coupons routes).
export const couponInclude = {
  referrer: { select: { id: true, name: true, email: true } },
  owner: { select: { id: true, name: true, email: true } },
} satisfies Prisma.CouponInclude;

export const toCoupon = (row: Prisma.CouponGetPayload<{ include: typeof couponInclude }>, stats: { uses: number; revenue: number } = { uses: 0, revenue: 0 }): Coupon => {
  const student = row.referrer ?? row.owner;
  return {
    _id: row.id,
    code: row.code,
    kind: row.kind,
    value: row.value,
    courseIds: idList(row.courseIds),
    maxUses: row.maxUses,
    perUserOnce: row.perUserOnce,
    startsAt: row.startsAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    isActive: row.isActive,
    label: row.label,
    createdAt: row.createdAt.toISOString(),
    ...stats,
    type: row.referrerId ? 'referral' : row.ownerId ? 'reward' : 'campaign',
    student: student ? { _id: student.id, name: student.name ?? '', email: student.email } : null,
  };
};

export const toTestimonial = (row: Prisma.TestimonialGetPayload<object>): Testimonial => ({
  _id: row.id,
  position: row.position,
  name: row.name,
  role: row.role,
  image: avatarOf(row.image),
  rating: row.rating,
  feedback: row.feedback,
});

export const toAnnouncement = (row: Prisma.AnnouncementGetPayload<object> | null): Announcement => ({
  text: row?.text ?? '',
  href: row?.href ?? '',
  active: row?.active ?? false,
});

export const toHomeVideos = (row: Prisma.HomeVideosGetPayload<object> | null): HomeVideo[] =>
  ((row?.videos ?? []) as { videoId: string; title: string }[]).map(({ videoId, title }) => ({
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    title,
  }));

export const toLogEntry = (row: Prisma.LogGetPayload<object>, users: Map<string, { id: string; email: string; name: string | null }>): LogEntry => {
  const user = row.userId ? users.get(row.userId) : undefined;
  return {
    _id: row.id,
    createdAt: row.createdAt.toISOString(),
    level: row.level,
    method: row.method,
    url: row.url,
    status: row.status,
    durationMs: row.durationMs,
    ip: row.ip,
    userAgent: row.userAgent,
    user: row.userId ? { _id: row.userId, email: user?.email ?? null, name: user?.name ?? null } : null,
    error: row.error,
  };
};

export const toActivityEntry = (
  row: Prisma.AdminActivityGetPayload<object>,
  users: Map<string, { id: string; email: string; name: string | null; image: string | null }>
): ActivityEntry => {
  const user = users.get(row.userId);
  return {
    _id: row.id,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt.toISOString(),
    user: { _id: row.userId, name: user?.name ?? null, email: user?.email ?? null, image: user?.image ?? null },
    action: row.action,
    target: row.target,
    targetId: row.targetId,
    label: row.label,
    page: row.page,
    viaAssistant: row.assistantChangeId != null,
    changes: Array.isArray(row.changes) ? (row.changes as unknown as ActivityChange[]) : [],
  };
};

// ---- Video library --------------------------------------------------------

type VideoRow = Prisma.VideoGetPayload<object>;

const approvalOf = (value: string) => (value === 'pending' || value === 'rejected' ? value : 'approved');

export const toVideo = (row: VideoRow): Video => ({
  _id: row.id,
  videoId: row.videoId,
  fileName: row.fileName,
  durationSeconds: row.durationSeconds,
  fileSizeBytes: row.fileSizeBytes,
  status: row.status,
  thumbnailFrame: row.thumbnailFrame,
  chapters: row.chapters as unknown as ChapterMarker[],
  captions: row.captions as unknown as CaptionTrack[],
  createdAt: row.createdAt.toISOString(),
  uploadedById: row.uploadedById,
  approval: approvalOf(row.approval),
  approvalNote: row.approvalNote,
});

export const toLibrary = (row: Prisma.LibraryGetPayload<object>): Library => ({
  _id: row.id,
  name: row.name,
  videoIds: idList(row.videoIds),
  createdAt: row.createdAt.toISOString(),
  createdByEducatorId: row.educatorId,
});

// ---- Mock tests -------------------------------------------------------------

export const mockTestInclude = {
  questions: { select: { sectionId: true } },
  // Who wrote it and, for an educator's proposed changes, which test they change (admins only, below).
  educator: { select: { id: true, name: true } },
  revisionOf: { select: { id: true, title: true } },
  revision: { select: { id: true, review: true } },
  // Every attempt, in progress or submitted: either way a student's work goes with the test.
  _count: { select: { attempts: true } },
} satisfies Prisma.MockTestInclude;

type MockTestRow = Prisma.MockTestGetPayload<object> & {
  questions: { sectionId: string }[];
  // With mockTestInclude (other callers pass less).
  educator?: { id: string; name: string } | null;
  revisionOf?: { id: string; title: string } | null;
  revision?: { id: string; review: string } | null;
};

/** `withAdminFields` adds the attempt count; pass the row with mockTestInclude for it. */
export const toMockTestSummary = (row: MockTestRow & { _count?: { attempts: number } }, withAdminFields = false): MockTestSummary => {
  const sections = sectionList(row.sections);
  const questions = row.questions.filter((q) => sections.some((s) => s.id === q.sectionId));
  return {
    _id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    durationMinutes: row.durationMinutes,
    sections: sections.map((s) => ({ ...s, questionCount: questions.filter((q) => q.sectionId === s.id).length })),
    questionCount: questions.length,
    totalMarks: totalMarks(sections, questions),
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    courseId: row.courseId,
    couponCode: row.couponCode,
    exam: row.exam,
    ...(withAdminFields && {
      attemptCount: row._count?.attempts ?? 0,
      educator: row.educator ? { _id: row.educator.id, name: row.educator.name } : null,
      review: { status: (['submitted', 'returned'].includes(row.review) ? row.review : 'none') as TestReviewStatus, note: row.reviewNote, at: row.reviewAt?.toISOString() ?? null },
      revisionOf: row.revisionOf ? { _id: row.revisionOf.id, title: row.revisionOf.title } : null,
      revision: row.revision ? { _id: row.revision.id, status: (['submitted', 'returned'].includes(row.revision.review) ? row.revision.review : 'none') as TestReviewStatus } : null,
    }),
  };
};

type QuestionRow = Prisma.MockQuestionGetPayload<object>;
type TestReviewStatus = 'none' | 'submitted' | 'returned';

export const toAdminQuestion = (row: QuestionRow): AdminQuestion => ({
  _id: row.id,
  sectionId: row.sectionId,
  position: row.position,
  text: row.text,
  imageUrl: row.imageUrl ?? undefined,
  imagePosition: row.imagePosition as ImagePosition,
  options: optionList(row.options),
  correctIndex: row.correctIndex,
  explanation: row.explanation,
});

// Sent while an attempt is open: never the answer or the explanation.
export const toExamQuestion = (row: QuestionRow): ExamQuestion => ({
  _id: row.id,
  sectionId: row.sectionId,
  text: row.text,
  imageUrl: row.imageUrl ?? undefined,
  imagePosition: row.imagePosition as ImagePosition,
  options: optionList(row.options),
});

export const toReviewQuestion = (row: QuestionRow, answers: Record<string, number>): ReviewQuestion => ({
  ...toExamQuestion(row),
  correctIndex: row.correctIndex,
  explanation: row.explanation,
  chosenIndex: answers[row.id] ?? null,
});

type AttemptRow = Prisma.TestAttemptGetPayload<object>;

export const toAttemptSummary = (row: AttemptRow, marks: number): AttemptSummary => ({
  _id: row.id,
  testId: row.testId,
  startedAt: row.startedAt.toISOString(),
  deadline: row.deadline.toISOString(),
  submittedAt: row.submittedAt?.toISOString() ?? null,
  score: row.score,
  totalMarks: marks,
  correct: row.correct,
  wrong: row.wrong,
  unattempted: row.unattempted,
  timeTakenSeconds: timeTaken(row),
  sectionScores: sectionScoreList(row.sectionScores),
  liveTestId: row.liveTestId,
});

/** What a student sees of an attempt: the exam while it's open, the result and review once submitted. */
/** Pass the row when it's already at hand (a just-started attempt) to skip reading it again. */
export async function toAttemptDetail(attemptId: string, attempt?: Prisma.TestAttemptGetPayload<object>): Promise<AttemptDetail> {
  const row = attempt ?? (await prisma.testAttempt.findUniqueOrThrow({ where: { id: attemptId } }));
  // Every student in a test shares one in-memory copy of it (mockTestCache).
  const test = await cachedMockTest(row.testId);
  if (!test) throw new ApiError(404, 'Mock test not found');
  const summary = toMockTestSummary(test);
  const questions = orderQuestions(test.questions, sectionList(test.sections));
  const answers = answerMap(row.answers);
  const base = toAttemptSummary(row, summary.totalMarks);
  if (!row.submittedAt) {
    return {
      ...base,
      status: 'open',
      test: summary,
      questions: questions.map(toExamQuestion),
      answers,
      marked: idList(row.marked),
      serverNow: new Date().toISOString(),
    };
  }
  // A live attempt shows its score and answers at once, but its rank (among that live test's attempts),
  // the rank list and "How you compare" wait for the live test to end, while others are still writing.
  const liveEnd = await liveEndOf(row.liveTestId);
  const review = { ...base, status: 'submitted' as const, test: summary, questions: questions.map((q) => toReviewQuestion(q, answers)), sectionScores: sectionScoreList(row.sectionScores) };
  if (liveEnd && Date.now() < liveEnd) {
    return { ...review, rank: null, percentile: null, rankedCount: 0, isRanked: false, comparison: null, rankAt: new Date(liveEnd).toISOString() };
  }
  const ranked = row.liveTestId ? await liveRankings(row.liveTestId) : await rankings(row.testId);
  const mine = ranked.find((r) => r.attemptId === row.id);
  return {
    ...review,
    rank: mine?.rank ?? null,
    percentile: mine ? percentileOf(ranked, mine.score) : null,
    rankedCount: ranked.length,
    isRanked: !!mine,
    comparison: await testComparison(row.liveTestId ? `live:${row.liveTestId}` : row.testId, ranked),
    rankAt: null,
  };
}

// Students see each other on the leaderboard as "Asha K.", never their email.
const shortName = (name: string | null) => {
  const [first = 'Student', ...rest] = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
};

export const toLeaderboardEntries = (ranked: RankedAttempt[], users: Map<string, { id: string; name: string | null; image: string | null }>): LeaderboardEntry[] =>
  ranked.map((r) => {
    const u = users.get(r.userId);
    return {
      rank: r.rank,
      student: { _id: r.userId, name: shortName(u?.name ?? null), imageUrl: avatarOf(u?.image) },
      score: r.score,
      timeTakenSeconds: r.timeTakenSeconds,
    };
  });

/** A series' overall live rank rows, named like the leaderboards ("First L."). */
export const toSeriesLiveEntries = (rows: SeriesLiveRow[], users: Map<string, { id: string; name: string | null; image: string | null }>): SeriesLiveEntry[] =>
  rows.map((r) => {
    const u = users.get(r.userId);
    return { rank: r.rank, student: { _id: r.userId, name: shortName(u?.name ?? null), imageUrl: avatarOf(u?.image) }, score: r.score, testsTaken: r.testsTaken };
  });

// ---- File library -----------------------------------------------------------

export const toFileCollection = (row: Prisma.FileCollectionGetPayload<object>, stats?: { count: number; bytes: number }): FileCollection => ({
  _id: row.id,
  name: row.name,
  fileCount: stats?.count ?? 0,
  totalBytes: stats?.bytes ?? 0,
  createdAt: row.createdAt.toISOString(),
  createdByEducatorId: row.educatorId,
});

export const libraryFileInclude = { collection: { select: { name: true } } } satisfies Prisma.LibraryFileInclude;

export const toLibraryFile = (row: Prisma.LibraryFileGetPayload<{ include: typeof libraryFileInclude }>, usage: Map<string, number>): LibraryFile => ({
  _id: row.id,
  title: row.title,
  fileName: row.fileName,
  sizeBytes: row.sizeBytes,
  position: row.position,
  collectionId: row.collectionId,
  collectionName: row.collection.name,
  createdAt: row.createdAt.toISOString(),
  usedIn: usage.get(row.id) ?? 0,
  uploadedById: row.uploadedById,
  approval: approvalOf(row.approval),
  approvalNote: row.approvalNote,
});

type AdminAttemptRow = AttemptRow & { user: { id: string; name: string | null; email: string; image: string | null } };

export const toAdminAttempt = (
  row: AdminAttemptRow,
  extra: { attemptNumber: number; rank: number | null; totalMarks: number; questionCount: number },
): AdminAttempt => ({
  _id: row.id,
  student: { _id: row.user.id, name: row.user.name ?? '', email: row.user.email, imageUrl: avatarOf(row.user.image) },
  attemptNumber: extra.attemptNumber,
  // submitAttempt stamps a clock-ended attempt with its deadline.
  status: !row.submittedAt ? 'in_progress' : row.submittedAt.getTime() >= row.deadline.getTime() ? 'time_up' : 'submitted',
  startedAt: row.startedAt.toISOString(),
  submittedAt: row.submittedAt?.toISOString() ?? null,
  deadline: row.deadline.toISOString(),
  score: row.score,
  totalMarks: extra.totalMarks,
  correct: row.correct,
  wrong: row.wrong,
  unattempted: row.unattempted,
  answeredCount: Object.keys(answerMap(row.answers)).length,
  questionCount: extra.questionCount,
  timeTakenSeconds: timeTaken(row),
  rank: extra.rank,
});

// ---- Bin ------------------------------------------------------------------

export const toBinEntry = (row: Prisma.BinItemGetPayload<object>, names: Map<string, string>): BinEntry => ({
  _id: row.id,
  kind: row.kind as BinKind,
  label: row.label,
  detail: row.detail,
  deletedAt: row.deletedAt.toISOString(),
  deletedByName: (row.deletedBy && names.get(row.deletedBy)) || null,
  purgeAt: row.purgeAt.toISOString(),
});

export const campaignInclude = { coupon: { select: { code: true } } } satisfies Prisma.CampaignInclude;

export const toCampaign = (
  row: Prisma.CampaignGetPayload<{ include: typeof campaignInclude }>,
  stats: CampaignStats = { visits: 0, signups: 0, sales: 0, revenue: 0, spend: 0 }
): Campaign => ({
  _id: row.id,
  name: row.name,
  slug: row.slug,
  source: row.source,
  medium: row.medium,
  landingPath: row.landingPath,
  startsAt: row.startsAt?.toISOString() ?? null,
  endsAt: row.endsAt?.toISOString() ?? null,
  budget: row.budget,
  notes: row.notes,
  couponId: row.couponId,
  couponCode: row.coupon?.code ?? null,
  createdAt: row.createdAt.toISOString(),
  stats,
});

// ---- Bundles ----------------------------------------------------------------

type BundleRow = Prisma.BundleGetPayload<object>;

/** `courses` are already serialized and in order; `pricing` is for a signed-in student. */
export const toBundle = (
  row: BundleRow,
  courses: Course[],
  separatePrice: number,
  pricing: { ownedCourseIds: string[]; price: number } = { ownedCourseIds: [], price: row.price }
): Bundle => ({
  _id: row.id,
  title: row.title,
  slug: row.slug,
  description: row.description,
  price: row.price,
  courseIds: idList(row.courseIds),
  isPublished: row.isPublished,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  courses,
  separatePrice,
  ownedCourseIds: pricing.ownedCourseIds,
  myPrice: pricing.price,
});

// ---- Test series --------------------------------------------------------------

/** A series' stored content, read defensively (it's JSON). */
export function seriesContentOf(value: Prisma.JsonValue): SeriesContentInput {
  if (!Array.isArray(value)) return [];
  return (value as unknown as SeriesContentInput).map((s) => ({
    sectionId: String(s.sectionId),
    title: String(s.title ?? ''),
    subsections: (Array.isArray(s.subsections) ? s.subsections : []).map((sub) => ({
      subsectionId: String(sub.subsectionId),
      title: String(sub.title ?? ''),
      items: (Array.isArray(sub.items) ? sub.items : []).map((i) => ({ testId: String(i.testId), isPreviewFree: Boolean(i.isPreviewFree) })),
    })),
  }));
}

/**
 * `tests` holds the serialized tests the caller may see. The public gets only those (and no empty
 * sub-sections or sections); admins get every item, with `test` absent for deleted ones.
 */
export function toTestSeries(row: Prisma.TestSeriesGetPayload<object>, tests: Map<string, MockTestSummary>, admin = false): TestSeries {
  const content: SeriesSection[] = seriesContentOf(row.content)
    .map((s) => ({
      ...s,
      subsections: s.subsections
        .map((sub) => ({ ...sub, items: sub.items.map((i) => ({ ...i, test: tests.get(i.testId) })).filter((i) => admin || i.test) }))
        .filter((sub) => admin || sub.items.length),
    }))
    .filter((s) => admin || s.subsections.length);
  const seen = new Set<string>();
  const ordered = content.flatMap((s) => s.subsections.flatMap((sub) => sub.items)).flatMap((i) => (i.test && !seen.has(i.testId) && seen.add(i.testId) ? [i.test] : []));
  return {
    _id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    exam: row.exam,
    thumbnail: row.thumbnail,
    price: row.price,
    discount: row.discount,
    content,
    tests: ordered,
    courseIds: idList(row.courseIds),
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ---- Study materials ------------------------------------------------------------

type StoredItem = { documentId?: unknown; isPreviewFree?: unknown };
const itemsOf = (items: unknown) =>
  (Array.isArray(items) ? (items as StoredItem[]) : []).map((i) => ({ documentId: String(i.documentId), isPreviewFree: Boolean(i.isPreviewFree) }));

/**
 * A study material's stored modules → submodules → PDFs, read defensively. The first study materials
 * were one level (sections → PDFs, `{ sectionId, title, items }`): each reads as a module with one
 * submodule of the same name, until the material is next saved.
 */
export function materialContentOf(value: Prisma.JsonValue): MaterialModule[] {
  if (!Array.isArray(value)) return [];
  return (value as Record<string, unknown>[]).map((m) =>
    Array.isArray(m.submodules)
      ? {
          moduleId: String(m.moduleId),
          title: String(m.title ?? ''),
          submodules: (m.submodules as Record<string, unknown>[]).map((s) => ({ submoduleId: String(s.submoduleId), title: String(s.title ?? ''), items: itemsOf(s.items) })),
        }
      : {
          moduleId: String(m.sectionId),
          title: String(m.title ?? ''),
          submodules: [{ submoduleId: `${String(m.sectionId)}-1`, title: String(m.title ?? ''), items: itemsOf(m.items) }],
        }
  );
}

/**
 * `files` holds the File Library PDFs it uses (title, size). The public gets only PDFs that still exist
 * (and no empty submodules or modules); admins get every item, with no title for a deleted file.
 */
export function toStudyMaterial(row: Prisma.StudyMaterialGetPayload<object>, files: Map<string, { title: string; sizeBytes: number }>, admin = false): StudyMaterial {
  const content = materialContentOf(row.content)
    .map((m) => ({
      ...m,
      submodules: m.submodules
        .map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, ...files.get(i.documentId) })).filter((i) => admin || i.title !== undefined) }))
        .filter((s) => admin || s.items.length),
    }))
    .filter((m) => admin || m.submodules.length);
  return {
    _id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    exam: row.exam,
    thumbnail: row.thumbnail,
    price: row.price,
    discount: row.discount,
    content,
    documentCount: content.reduce((n, m) => n + m.submodules.reduce((k, s) => k + s.items.length, 0), 0),
    courseIds: idList(row.courseIds),
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ---- Live mock tests ------------------------------------------------------------

export const toLiveTest = (
  row: Prisma.LiveTestGetPayload<object>,
  test: MockTestSummary,
  admin?: { registeredCount: number; attemptCount: number },
  series: LiveTest['series'] = null,
  number: LiveTest['number'] = null
): LiveTest => {
  const startsAt = row.startsAt.getTime();
  return {
    _id: row.id,
    title: row.title,
    startsAt: row.startsAt.toISOString(),
    entryClosesAt: new Date(startsAt + row.entryMinutes * 60_000).toISOString(),
    endsAt: new Date(startsAt + test.durationMinutes * 60_000).toISOString(),
    entryMinutes: row.entryMinutes,
    isFree: row.isFree,
    isPublished: row.isPublished,
    series,
    number,
    test: {
      _id: test._id,
      title: test.title,
      slug: test.slug,
      questionCount: test.questionCount,
      totalMarks: test.totalMarks,
      durationMinutes: test.durationMinutes,
      sections: test.sections,
      instructions: test.instructions,
    },
    ...admin,
  };
};

/** A live test series with its live tests (in start order); `buyerCount` for admins. */
export const toLiveSeries = (row: Prisma.LiveSeriesGetPayload<object>, lives: LiveTest[], buyerCount?: number): LiveSeries => ({
  _id: row.id,
  title: row.title,
  slug: row.slug,
  description: row.description,
  exam: row.exam,
  thumbnail: row.thumbnail,
  price: row.price,
  discount: row.discount,
  courseIds: idList(row.courseIds),
  isPublished: row.isPublished,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  lives: [...lives].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
  ...(buyerCount != null && { buyerCount }),
});
