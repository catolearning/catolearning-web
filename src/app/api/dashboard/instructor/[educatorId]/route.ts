import { calculateRating } from '@/features/courses/lib/courseStats';
import type { InstructorDashboard } from '@/features/dashboard/types';
import { prisma } from '@/server/db';
import { assertOwner, route } from '@/server/guard';
import { enrollmentInclude, toEnrollments } from '@/server/serializers';

const RECENT_LIMIT = 5;

export const GET = route<{ educatorId: string }>(
  async (_req, { params, caller }): Promise<InstructorDashboard> => {
    const { educatorId } = params;
    assertOwner(caller, educatorId);
    const inCourses = { course: { educatorId } };
    const [courses, students, earnings, enrollments] = await Promise.all([
      prisma.course.findMany({ where: { educatorId }, select: { ratings: { select: { userId: true, rating: true } } } }),
      prisma.enrollment.findMany({ where: inCourses, distinct: ['studentId'], select: { studentId: true } }),
      prisma.payment.aggregate({ where: { ...inCourses, status: 'paid' }, _sum: { amount: true } }),
      prisma.enrollment.findMany({ where: inCourses, include: enrollmentInclude, orderBy: { enrolledAt: 'desc' }, take: RECENT_LIMIT }),
    ]);
    return {
      courseCount: courses.length,
      studentCount: students.length,
      totalEarnings: earnings._sum.amount ?? 0,
      averageRating: courses.length ? (courses.reduce((sum, c) => sum + calculateRating({ courseRatings: c.ratings }), 0) / courses.length).toFixed(1) : '0.0',
      recentEnrollments: await toEnrollments(enrollments),
    };
  },
  { roles: ['instructor', 'admin'] }
);
