import type { AdminDashboard } from '@/features/dashboard/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { enrollmentInclude, paymentInclude, toEnrollments, toPayment } from '@/server/serializers';

const RECENT_LIMIT = 5;

export const GET = route(
  async (): Promise<AdminDashboard> => {
    const [totalCourses, totalStudents, revenue, pendingPayments, enrollments, payments] = await Promise.all([
      prisma.course.count(),
      prisma.user.count({ where: { role: 'student' } }),
      prisma.payment.aggregate({ where: { status: 'paid' }, _sum: { amount: true } }),
      prisma.payment.count({ where: { status: 'pending' } }),
      prisma.enrollment.findMany({ include: enrollmentInclude, orderBy: { enrolledAt: 'desc' }, take: RECENT_LIMIT }),
      prisma.payment.findMany({ include: paymentInclude, orderBy: { createdAt: 'desc' }, take: RECENT_LIMIT }),
    ]);
    return {
      totalCourses,
      totalStudents,
      totalRevenue: revenue._sum.amount ?? 0,
      pendingPayments,
      recentEnrollments: await toEnrollments(enrollments),
      recentPayments: payments.map(toPayment),
    };
  },
  { roles: ['admin'] }
);
