import type { EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { ApiError } from '@/api/errors';
import { db, mockRequest } from '@/api/mock/db';
import { toEnrollment } from '@/api/mock/relations';
import { requireSession } from '@/api/mock/session';
import { discountedPrice } from '@/features/courses/lib/courseStats';

// Backend: GET /enrollments?educatorId=, POST/PATCH/DELETE /enrollments(/:id),
// GET /me/enrollments, POST /me/checkout.

export interface EnrollmentFilters {
  /** Only enrollments in this educator's courses. */
  educatorId?: string;
}

export const listEnrollments = (filters: EnrollmentFilters = {}) =>
  mockRequest(() => {
    const courseIds = filters.educatorId
      ? new Set(db.all('courses').filter((c) => c.educatorId === filters.educatorId).map((c) => c._id))
      : null;
    return db
      .all('enrollments')
      .filter((e) => !courseIds || courseIds.has(e.courseId))
      .map(toEnrollment);
  });

export const createEnrollment = (input: EnrollmentInput) =>
  mockRequest(() => toEnrollment(db.insert('enrollments', { ...input, enrolledAt: new Date().toISOString() })));

export const updateEnrollment = (id: string, input: Partial<EnrollmentInput>) => mockRequest(() => toEnrollment(db.update('enrollments', id, input)));

export const deleteEnrollment = (id: string) => mockRequest(() => db.remove('enrollments', id));

// The signed-in student's own enrollments.
export const listMyEnrollments = () =>
  mockRequest(() => {
    const { user } = requireSession('student');
    return db
      .all('enrollments')
      .filter((e) => e.studentId === user._id)
      .map(toEnrollment);
  });

// Pays for and enrolls the signed-in student in one step. The price is
// computed here, never taken from the client. A real backend would do this
// in a payment-gateway webhook; the mock just marks it paid.
export const checkout = (courseId: string, method: PaymentMethod) =>
  mockRequest(() => {
    const { user } = requireSession('student');
    const course = db.get('courses', courseId);
    if (db.all('enrollments').some((e) => e.studentId === user._id && e.courseId === courseId)) {
      throw new ApiError(409, 'Already enrolled');
    }
    const now = new Date().toISOString();
    const amount = Number(discountedPrice(course).toFixed(2));
    db.insert('payments', { studentId: user._id, courseId, amount, currency: 'INR', status: 'paid', method, createdAt: now });
    return toEnrollment(db.insert('enrollments', { studentId: user._id, courseId, enrolledAt: now }));
  });
