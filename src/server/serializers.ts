import 'server-only';
import { assets } from '@/assets/assets';
import type { Course, Lesson, Module } from '@/features/courses/types';
import type { Enrollment, Payment, PaymentStatus } from '@/features/enrollments/types';
import type { CaptionTrack, ChapterMarker, Library, Video } from '@/features/library/types';
import type { Testimonial } from '@/features/home/types';
import type { LogEntry } from '@/features/logs/types';
import type { Admin, Educator, Student } from '@/features/people/types';
import type { PersonSummary } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { embedUrl } from './bunny';
import type { Caller } from './guard';
import { idList, prisma } from './db';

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
  ratings: true,
  _count: { select: { enrollments: true } },
} satisfies Prisma.CourseInclude;

type CourseRow = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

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
      submoduleContent: sub.submoduleContent.map((lesson) =>
        locked(lesson) ? { ...lesson, videoMeta: undefined, lessonUrl: null } : { ...lesson, lessonUrl: lessonUrl(lesson) }
      ),
    })),
  }));
}

export const toCourse = (row: CourseRow, canWatch: boolean): Course => ({
  _id: row.id,
  courseTitle: row.courseTitle,
  slug: row.slug,
  courseDescription: row.courseDescription,
  courseThumbnail: row.courseThumbnail,
  coursePrice: row.coursePrice,
  discount: row.discount,
  isPublished: row.isPublished,
  isComingSoon: row.isComingSoon,
  educatorId: row.educatorId,
  educator: row.educator ? { ...person(row.educator)!, bio: row.educator.bio || undefined } : null,
  courseContent: withLessonUrls(row.courseContent as unknown as Module[], canWatch, row.isPublished),
  courseRatings: row.ratings.map((r) => ({ userId: r.userId, rating: r.rating })),
  enrollmentCount: row._count.enrollments,
  createdAt: row.createdAt.toISOString(),
});

/** Ids of the given courses the caller may watch in full. */
export async function watchableCourseIds(caller: Caller | null, courses: { id: string }[]): Promise<Set<string>> {
  if (!caller) return new Set();
  if (caller.role === 'admin') return new Set(courses.map((c) => c.id));
  const enrolled = await prisma.enrollment.findMany({
    where: { studentId: caller.id, courseId: { in: courses.map((c) => c.id) } },
    select: { courseId: true },
  });
  return new Set(enrolled.map((e) => e.courseId));
}

export async function toCourses(rows: CourseRow[], caller: Caller | null): Promise<Course[]> {
  const watchable = await watchableCourseIds(caller, rows);
  return rows.map((row) => toCourse(row, watchable.has(row.id)));
}

// ---- People ---------------------------------------------------------------

export const educatorInclude = { _count: { select: { courses: true } } } satisfies Prisma.EducatorInclude;
export const studentInclude = { _count: { select: { enrollments: true } } } satisfies Prisma.UserInclude;

export const toEducator = (row: Prisma.EducatorGetPayload<{ include: typeof educatorInclude }>): Educator => ({
  _id: row.id,
  name: row.name,
  imageUrl: avatarOf(row.image),
  bio: row.bio ?? undefined,
  courseCount: row._count.courses,
});

export const adminInclude = { _count: { select: { accounts: true } } } satisfies Prisma.UserInclude;

export const toAdmin = (row: Prisma.UserGetPayload<{ include: typeof adminInclude }>, caller: Caller, configEmails: string[]): Admin => ({
  ...user(row),
  joinedAt: row.createdAt.toISOString(),
  fromServerConfig: configEmails.includes(row.email.toLowerCase()),
  isYou: row.id === caller.id,
  hasSignedIn: row._count.accounts > 0,
});

export const toStudent = (row: Prisma.UserGetPayload<{ include: typeof studentInclude }>): Student => ({
  ...user(row),
  joinedAt: row.createdAt.toISOString(),
  enrollmentCount: row._count.enrollments,
});

// ---- Enrollments & payments ----------------------------------------------

export const enrollmentInclude = { student: true, course: { select: { id: true, courseTitle: true } } } satisfies Prisma.EnrollmentInclude;
type EnrollmentRow = Prisma.EnrollmentGetPayload<{ include: typeof enrollmentInclude }>;

// Joins each enrollment to the latest payment for the same student + course.
export async function toEnrollments(rows: EnrollmentRow[]): Promise<Enrollment[]> {
  const payments = rows.length
    ? await prisma.payment.findMany({
        where: { OR: rows.map((e) => ({ studentId: e.studentId, courseId: e.courseId })) },
        orderBy: { createdAt: 'asc' },
        select: { studentId: true, courseId: true, status: true },
      })
    : [];
  const statusOf = new Map(payments.map((p) => [`${p.studentId}:${p.courseId}`, p.status as PaymentStatus]));
  return rows.map((row) => ({
    _id: row.id,
    studentId: row.studentId,
    courseId: row.courseId,
    enrolledAt: row.enrolledAt.toISOString(),
    student: person(row.student),
    course: courseSummary(row.course),
    paymentStatus: statusOf.get(`${row.studentId}:${row.courseId}`) ?? null,
  }));
}

export const toEnrollment = async (row: EnrollmentRow) => (await toEnrollments([row]))[0];

export const paymentInclude = enrollmentInclude satisfies Prisma.PaymentInclude;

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
  createdAt: row.createdAt.toISOString(),
  student: person(row.student),
  course: courseSummary(row.course),
});

export const toTestimonial = (row: Prisma.TestimonialGetPayload<object>): Testimonial => ({
  _id: row.id,
  position: row.position,
  name: row.name,
  role: row.role,
  image: avatarOf(row.image),
  rating: row.rating,
  feedback: row.feedback,
});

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

// ---- Video library --------------------------------------------------------

type VideoRow = Prisma.VideoGetPayload<object>;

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
});

export const toLibrary = (row: Prisma.LibraryGetPayload<object>): Library => ({
  _id: row.id,
  name: row.name,
  videoIds: idList(row.videoIds),
  createdAt: row.createdAt.toISOString(),
});
