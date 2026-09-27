import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { enrollmentInclude, toEnrollments } from '@/server/serializers';

export const GET = route(
  async (_req, { caller }) => {
    const rows = await prisma.enrollment.findMany({ where: { studentId: caller!.id }, include: enrollmentInclude, orderBy: { enrolledAt: 'asc' } });
    return toEnrollments(rows);
  },
  { roles: ['student'] }
);
