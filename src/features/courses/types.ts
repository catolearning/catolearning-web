// Course types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { VideoMeta } from '@/features/library';
import type { ISODate, Id, PersonSummary } from '@/shared/types';

// Course content is three levels deep: modules > submodules > lessons. Every
// lesson lives inside a submodule; none attach straight to a module.
export interface Lesson {
  lessonId: Id;
  lessonOrder: number;
  lessonTitle: string;
  /** Whole minutes. */
  lessonDuration: number;
  /** Null when the caller may not watch it (paid lesson, not enrolled). */
  lessonUrl: string | null;
  isPreviewFree: boolean;
  videoMeta?: VideoMeta;
}

export interface Submodule {
  submoduleId: Id;
  submoduleOrder: number;
  submoduleTitle: string;
  submoduleContent: Lesson[];
}

export interface Module {
  moduleId: Id;
  moduleOrder: number;
  moduleTitle: string;
  moduleContent: Submodule[];
}

export interface CourseRating {
  userId: Id;
  rating: number;
}

export interface Course {
  _id: Id;
  courseTitle: string;
  /** The readable part of the course page's URL: /course/<slug>. */
  slug: string;
  /** Trusted HTML — must be sanitized server-side once educators author it. */
  courseDescription: string;
  courseThumbnail: string;
  coursePrice: number;
  /** Percentage off coursePrice. */
  discount: number;
  /** Months of access a purchase gives; null means no end date. */
  validityMonths: number | null;
  isPublished: boolean;
  /** Listed ahead of launch: visible, but not buyable and with no previews. Never true alongside isPublished. */
  isComingSoon: boolean;
  educatorId: Id;
  /** With the educator's bio, for the course page's "Your educator". */
  educator: (PersonSummary & { bio?: string }) | null;
  /** Educators teaching it beside the main one, in order (shown after them). */
  coEducators: (PersonSummary & { bio?: string })[];
  courseContent: Module[];
  /** Counted from courseContent on the server, so lists can show them without it. */
  outline: CourseOutline;
  courseRatings: CourseRating[];
  enrollmentCount: number;
  createdAt: ISODate;
  /** Its last save; an educator's save sends the one they loaded, so a co-educator's newer save isn't overwritten. */
  updatedAt: ISODate;
  /** Admins only: where an educator's submission stands (see CourseReviewInfo). */
  review?: CourseReviewInfo;
  /** Course page only: the published test series its students get with it. */
  includedSeries?: { _id: Id; title: string; slug: string; testCount: number }[];
}

/** How much a course holds, for cards, search and filters. */
export interface CourseOutline {
  lessons: number;
  sections: number;
  /** Every lesson's length together, in whole minutes. */
  minutes: number;
  /** A lesson is marked free preview (coming-soon courses still keep theirs closed: check isComingSoon). */
  hasPreview: boolean;
  /** Only when asked for (the Courses page's search matches them). */
  lessonTitles?: string[];
}

/**
 * A course as the course list sends it (GET /api/courses): everything but its lessons, which only the course
 * page, the player and the student's own courses (GET /api/me/courses) need, and the educators without their bios.
 * A full Course can be used wherever one of these is expected.
 */
export interface ListedCourse extends Omit<Course, 'courseContent' | 'educator' | 'coEducators' | 'includedSeries'> {
  educator: PersonSummary | null;
  coEducators: PersonSummary[];
}

/**
 * An educator's submission: 'submitted' waits for an admin (the educator can't edit it meanwhile),
 * 'returned' was sent back with `note`. `hasPendingEdit`: a listed course has changes waiting that
 * students don't see yet.
 */
export interface CourseReviewInfo {
  status: 'none' | 'submitted' | 'returned';
  note: string;
  at: ISODate | null;
  hasPendingEdit: boolean;
}

/** What the course editor sends on create/update; the server owns the rest. */
export type CourseInput = Pick<
  Course,
  | 'courseTitle'
  | 'courseDescription'
  | 'courseThumbnail'
  | 'coursePrice'
  | 'discount'
  | 'validityMonths'
  | 'isPublished'
  | 'isComingSoon'
  | 'educatorId'
  | 'courseContent'
> & {
  /** Empty or missing: the server picks one (from the title while the course is a draft). */
  slug?: string;
  /** Educators teaching it beside the main one, in order (admins only; an educator's save leaves them as they are). */
  coEducatorIds?: Id[];
};

export interface CourseSummary {
  _id: Id;
  courseTitle: string;
}

export interface PlatformStats {
  totalStudents: number;
  totalCourses: number;
  /** Length of every published lesson together. */
  totalMinutes: number;
  ratingCount: number;
  averageRating: string;
}

/** Several courses sold together at one price (/bundles/<slug>). */
export interface Bundle {
  _id: Id;
  title: string;
  slug: string;
  /** Plain text. */
  description: string;
  price: number;
  /** Its courses in order (admins: whatever was picked, published or not). */
  courseIds: Id[];
  isPublished: boolean;
  createdAt: ISODate;
  /** Its last save (the sitemap's lastmod). */
  updatedAt: ISODate;
  /** Its courses, in order. The public sees only listed ones. */
  courses: Course[];
  /** What the courses cost bought one by one (after their own discounts). */
  separatePrice: number;
  /** For a signed-in student: the courses they already have, and the price with those taken off. */
  ownedCourseIds: Id[];
  myPrice: number;
}

export type BundleInput = Pick<Bundle, 'title' | 'description' | 'price' | 'courseIds' | 'isPublished'> & {
  /** Empty or missing: made from the title. */
  slug?: string;
};

// ---- Lesson analytics (admin) ---------------------------------------------------------------

export interface LessonAnalytics {
  lessonId: string;
  moduleTitle: string;
  submoduleTitle: string;
  lessonTitle: string;
  /** Null for a lesson without a Bunny video. */
  videoId: string | null;
  lengthSeconds: number;
  /** Bunny's view count for the video since it was uploaded (it counts every viewer, admins included). */
  views: number;
  /** Students of this course who ticked the lesson off (90% watched, or marked). Null for educators, who don't see enrolment numbers. */
  completed: number | null;
  /** completed out of the course's students, 0–100. */
  completionRate: number;
  /** Bunny's retention: percent still watching at evenly spaced points through the video. */
  retention: number[];
  /** The average of `retention`: roughly how much of the video a viewer watches, 0–100. */
  averageRetention: number | null;
  /** Where (0–1 through the video) under half the viewers are left; null if most watch to the end. */
  dropOffAt: number | null;
}

export interface CourseAnalytics {
  courseId: string;
  courseTitle: string;
  /** How many students the course has; null for educators, who don't see enrolment numbers. */
  students: number | null;
  lessons: LessonAnalytics[];
  /** Set when Bunny couldn't be reached (the course's own numbers still show). */
  error: string | null;
}
