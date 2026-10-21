import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { enrollmentInput } from '@/server/schemas';
import { enrollmentInclude, toEnrollment, toEnrollments } from '@/server/serializers';

export const GET = route(
  async () => {
    const rows = await prisma.enrollment.findMany({ include: enrollmentInclude, orderBy: { enrolledAt: 'asc' } });
    return toEnrollments(rows);
  },
  { roles: ['admin'] }
);

// Manual enrollment (no payment).
export const POST = route(
  async (req) => {
    const input = await parseBody(req, enrollmentInput);
    return toEnrollment(await prisma.enrollment.create({ data: input, include: enrollmentInclude }));
  },
  { roles: ['admin'] }
);
