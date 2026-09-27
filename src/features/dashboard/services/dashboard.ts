import type { AdminDashboard, InstructorDashboard } from '@/features/dashboard/types';
import { db, mockRequest } from '@/api/mock/db';
import { newestFirst, toEnrollment, toPayment } from '@/api/mock/relations';
import { calculateRating } from '@/features/courses/lib/courseStats';

// Backend: GET /dashboard/admin, GET /dashboard/instructor/:educatorId.

const RECENT_LIMIT = 5;

const revenueOf = (payments: { status: string; amount: number }[]) =>
  payments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);

export const getAdminDashboard = () =>
  mockRequest((): AdminDashboard => {
    const payments = db.all('payments');
    return {
      totalCourses: db.all('courses').length,
      totalStudents: db.all('students').length,
      totalRevenue: revenueOf(payments),
      pendingPayments: payments.filter((p) => p.status === 'pending').length,
      recentEnrollments: newestFirst(db.all('enrollments'), (e) => e.enrolledAt).slice(0, RECENT_LIMIT).map(toEnrollment),
      recentPayments: newestFirst(payments, (p) => p.createdAt).slice(0, RECENT_LIMIT).map(toPayment),
    };
  });

export const getInstructorDashboard = (educatorId: string) =>
  mockRequest((): InstructorDashboard => {
    const courses = db.all('courses').filter((c) => c.educatorId === educatorId);
    const courseIds = new Set(courses.map((c) => c._id));
    const enrollments = db.all('enrollments').filter((e) => courseIds.has(e.courseId));
    return {
      courseCount: courses.length,
      studentCount: new Set(enrollments.map((e) => e.studentId)).size,
      totalEarnings: revenueOf(db.all('payments').filter((p) => courseIds.has(p.courseId))),
      averageRating: courses.length ? (courses.reduce((sum, c) => sum + calculateRating(c), 0) / courses.length).toFixed(1) : '0.0',
      recentEnrollments: newestFirst(enrollments, (e) => e.enrolledAt).slice(0, RECENT_LIMIT).map(toEnrollment),
    };
  });
