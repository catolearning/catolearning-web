import { prisma } from '@/server/db';
import { parseBody, route, scopedEducatorId, searchParams } from '@/server/guard';
import { enrollmentInput } from '@/server/schemas';
import { enrollmentInclude, toEnrollment, toEnrollments } from '@/server/serializers';

// Instructors only see enrollments in their own courses.
export const GET = route(
  async (req, { caller }) => {
    const educatorId = scopedEducatorId(caller!, searchParams(req).get('educatorId'));
    const rows = await prisma.enrollment.findMany({
      where: educatorId ? { course: { educatorId } } : {},
      include: enrollmentInclude,
      orderBy: { enrolledAt: 'asc' },
    });
    return toEnrollments(rows);
  },
  { roles: ['instructor', 'admin'] }
);

// Manual enrollment (no payment), admin only.
export const POST = route(
  async (req) => {
    const input = await parseBody(req, enrollmentInput);
    return toEnrollment(await prisma.enrollment.create({ data: input, include: enrollmentInclude }));
  },
  { roles: ['admin'] }
);
