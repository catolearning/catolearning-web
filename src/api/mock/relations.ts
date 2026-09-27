import type { Course, CourseSummary } from '@/features/courses/types';
import type { Enrollment, Payment } from '@/features/enrollments/types';
import type { Educator, Student } from '@/features/people/types';
import type { PersonSummary } from '@/shared/types';
import { db } from './db';
import type { CourseRecord, EducatorRecord, EnrollmentRecord, PaymentRecord, StudentRecord } from './types';

// Joins the mock database performs before returning rows — the equivalent of
// a backend's populate/JOIN. Goes away with the mock.

const person = (row: { _id: string; name: string; imageUrl: string } | undefined): PersonSummary | null =>
  row ? { _id: row._id, name: row.name, imageUrl: row.imageUrl } : null;

const courseSummary = (id: string): CourseSummary | null => {
  const course = db.find('courses', id);
  return course ? { _id: course._id, courseTitle: course.courseTitle } : null;
};

export const toCourse = (row: CourseRecord): Course => ({
  ...row,
  educator: person(db.find('educators', row.educatorId)),
  enrollmentCount: db.all('enrollments').filter((e) => e.courseId === row._id).length,
});

export const toEducator = (row: EducatorRecord): Educator => ({
  ...row,
  courseCount: db.all('courses').filter((c) => c.educatorId === row._id).length,
});

export const toStudent = (row: StudentRecord): Student => ({
  ...row,
  enrollmentCount: db.all('enrollments').filter((e) => e.studentId === row._id).length,
});

export const toEnrollment = (row: EnrollmentRecord): Enrollment => ({
  ...row,
  student: person(db.find('students', row.studentId)),
  course: courseSummary(row.courseId),
  paymentStatus: db.all('payments').find((p) => p.studentId === row.studentId && p.courseId === row.courseId)?.status ?? null,
});

export const toPayment = (row: PaymentRecord): Payment => ({
  ...row,
  student: person(db.find('students', row.studentId)),
  course: courseSummary(row.courseId),
});

export const newestFirst = <T>(rows: T[], dateOf: (row: T) => string) =>
  [...rows].sort((a, b) => new Date(dateOf(b)).getTime() - new Date(dateOf(a)).getTime());
