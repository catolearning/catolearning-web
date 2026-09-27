// Domain entities as the frontend receives them from the API. This is the
// contract a real backend must satisfy — the mock API in src/api/mock
// returns exactly these shapes.

export type Id = string;
export type ISODate = string;

export const ROLES = ['student', 'instructor', 'admin'] as const;
export type Role = (typeof ROLES)[number];

// Lightweight reference to a person, embedded in rows that point at one
// (a course's educator, an enrollment's student…).
export interface PersonSummary {
  _id: Id;
  name: string;
  imageUrl: string;
}

export interface User extends PersonSummary {
  email: string;
}

export interface Session {
  user: User;
  role: Role;
}

// ---- Courses -------------------------------------------------------------
// Course content is three levels deep: modules > submodules > lessons. Every
// lesson lives inside a submodule; none attach straight to a module.

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export interface SignedPlayback {
  enabled: boolean;
  expiresInMinutes: number;
}

export interface ChapterMarker {
  time: string;
  label: string;
}

export interface CaptionTrack {
  language: string;
  label: string;
}

// The playback-relevant part of a Video, snapshotted onto a lesson when an
// educator picks it from the library.
export interface VideoMeta {
  fileName: string;
  videoId: string;
  durationSeconds: number;
  status: VideoStatus;
  thumbnailFrame: number;
  signedPlayback: SignedPlayback;
  chapters: ChapterMarker[];
  captions: CaptionTrack[];
}

export interface Lesson {
  lessonId: Id;
  lessonOrder: number;
  lessonTitle: string;
  /** Whole minutes. */
  lessonDuration: number;
  lessonUrl: string;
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
  /** Trusted HTML — must be sanitized server-side once educators author it. */
  courseDescription: string;
  courseThumbnail: string;
  coursePrice: number;
  /** Percentage off coursePrice. */
  discount: number;
  isPublished: boolean;
  educatorId: Id;
  educator: PersonSummary | null;
  courseContent: Module[];
  courseRatings: CourseRating[];
  enrollmentCount: number;
  createdAt: ISODate;
}

/** What the course editor sends on create/update; the server owns the rest. */
export type CourseInput = Pick<
  Course,
  'courseTitle' | 'courseDescription' | 'courseThumbnail' | 'coursePrice' | 'discount' | 'isPublished' | 'educatorId' | 'courseContent'
>;

// ---- People --------------------------------------------------------------

export interface Educator extends User {
  bio?: string;
  courseCount: number;
}

export interface Student extends User {
  joinedAt: ISODate;
  enrollmentCount: number;
}

export type EducatorInput = Omit<Educator, '_id' | 'courseCount'>;
export type StudentInput = Omit<Student, '_id' | 'joinedAt' | 'enrollmentCount'>;

// ---- Enrollments & payments ---------------------------------------------

export interface CourseSummary {
  _id: Id;
  courseTitle: string;
}

export interface Enrollment {
  _id: Id;
  studentId: Id;
  courseId: Id;
  enrolledAt: ISODate;
  student: PersonSummary | null;
  course: CourseSummary | null;
  /** Status of the payment for this student + course, if any. */
  paymentStatus: PaymentStatus | null;
}

export type EnrollmentInput = Pick<Enrollment, 'studentId' | 'courseId'>;

export const PAYMENT_STATUSES = ['paid', 'pending', 'refunded', 'failed'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ['card', 'upi', 'netbanking'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Payment {
  _id: Id;
  studentId: Id;
  courseId: Id;
  amount: number;
  currency: 'INR';
  status: PaymentStatus;
  method: PaymentMethod;
  createdAt: ISODate;
  student: PersonSummary | null;
  course: CourseSummary | null;
}

export type PaymentInput = Pick<Payment, 'studentId' | 'courseId' | 'amount' | 'status' | 'method'>;

export interface CourseProgress {
  courseId: Id;
  lessonCompleted: Id[];
}

// ---- Video library -------------------------------------------------------

export interface Video extends VideoMeta {
  _id: Id;
  educatorId: Id;
  fileSizeBytes: number;
  createdAt: ISODate;
}

export type VideoPatch = Partial<Omit<Video, '_id' | 'educatorId' | 'createdAt'>>;

export interface Library {
  _id: Id;
  educatorId: Id;
  name: string;
  /** Ordered. */
  videoIds: Id[];
  createdAt: ISODate;
}

// ---- Marketing -----------------------------------------------------------

export interface Testimonial {
  name: string;
  role: string;
  image: string;
  rating: number;
  feedback: string;
}

// ---- Dashboards ----------------------------------------------------------

export interface AdminDashboard {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
  pendingPayments: number;
  recentEnrollments: Enrollment[];
  recentPayments: Payment[];
}

export interface InstructorDashboard {
  courseCount: number;
  studentCount: number;
  totalEarnings: number;
  averageRating: string;
  recentEnrollments: Enrollment[];
}

export interface PlatformStats {
  totalStudents: number;
  totalCourses: number;
  averageRating: string;
}
