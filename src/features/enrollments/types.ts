// Enrollment, payment and progress types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { CourseSummary } from '@/features/courses';
import type { ISODate, Id, PersonSummary } from '@/shared/types';

export interface Enrollment {
  _id: Id;
  studentId: Id;
  courseId: Id;
  enrolledAt: ISODate;
  /** When access ends (the course's validity at purchase, or set by an admin); null means never. */
  expiresAt: ISODate | null;
  student: PersonSummary | null;
  /** The student's numbers, to show and edit in the enrollment's form. */
  studentPhones: { phone: string | null; otherPhones: { number: string; label: string }[] };
  course: CourseSummary | null;
  /** Status of the payment for this student + course, if any. */
  paymentStatus: PaymentStatus | null;
  /**
   * 'course': an enrollment row. 'testSeries': a paid payment for a series (a series has no
   * enrollment row; access follows the payment). For those, courseId is ''.
   */
  kind: 'course' | 'testSeries';
  testSeriesId?: Id;
  testSeries?: { _id: Id; title: string } | null;
  /** Admins: the payment made for exactly this course or series (not via a bundle), if any. */
  payment?: { _id: Id; amount: number; method: PaymentMethod } | null;
}

/** An admin enrolling a student: a course or a test series, recorded as a paid payment of `amount` (0 = free). */
export type EnrollmentInput = {
  studentId: Id;
  courseId?: Id;
  testSeriesId?: Id;
  amount: number;
  method: PaymentMethod;
  expiresAt?: ISODate | null;
  /** The student's main number as typed. A new enrollment adds the numbers to theirs; an edit replaces them. */
  phone?: string;
  /** Other numbers, one per line, each optionally "Who: number". */
  otherPhones?: string;
};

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
  /** From Razorpay once paid: what the payer entered and paid with. */
  razorpayPaymentId: string | null;
  payerContact: string | null;
  payerEmail: string | null;
  paymentDetail: string | null;
  /** The course's price before a coupon, and the coupon used; null when none. */
  listPrice: number | null;
  couponCode: string | null;
  createdAt: ISODate;
  student: PersonSummary | null;
  course: CourseSummary | null;
  /** A bundle or test series purchase has that instead of a course (courseId is then ''). */
  bundleId: Id | null;
  bundle: { _id: Id; title: string } | null;
  testSeriesId: Id | null;
  testSeries: { _id: Id; title: string } | null;
  liveSeriesId: Id | null;
  liveSeries: { _id: Id; title: string } | null;
  studyMaterialId: Id | null;
  studyMaterial: { _id: Id; title: string } | null;
}

/** An admin's record: for a course, a bundle or a test series. */
export type PaymentInput = Pick<Payment, 'studentId' | 'amount' | 'status' | 'method'> & { courseId?: Id; bundleId?: Id; testSeriesId?: Id; liveSeriesId?: Id; studyMaterialId?: Id };

export interface CourseProgress {
  courseId: Id;
  lessonCompleted: Id[];
}

/** One page of the admin Payments list, with the coupon codes used (for its filter). */
export interface PaymentPage {
  rows: Payment[];
  total: number;
  all: number;
  couponCodes: string[];
}
