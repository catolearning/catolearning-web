import type { Course, Educator, Enrollment, Id, Library, Payment, Student, Testimonial, Video } from '@/types/entities';

// Rows as the mock database stores them: normalized, holding ids only.
// Services join related records onto these before returning them, the way
// a real backend would — see src/types/entities.ts for the returned shapes.

export type CourseRecord = Omit<Course, 'educator' | 'enrollmentCount'>;
export type EducatorRecord = Omit<Educator, 'courseCount'>;
export type StudentRecord = Omit<Student, 'enrollmentCount'>;
export type EnrollmentRecord = Omit<Enrollment, 'student' | 'course' | 'paymentStatus'>;
export type PaymentRecord = Omit<Payment, 'student' | 'course'>;

export interface ProgressRecord {
  _id: Id;
  studentId: Id;
  courseId: Id;
  lessonCompleted: Id[];
}

export interface Tables {
  courses: CourseRecord[];
  educators: EducatorRecord[];
  students: StudentRecord[];
  enrollments: EnrollmentRecord[];
  payments: PaymentRecord[];
  videos: Video[];
  libraries: Library[];
  progress: ProgressRecord[];
  testimonials: Testimonial[];
}

export type TableName = keyof Tables;
export type Row<T extends TableName> = Tables[T][number];
