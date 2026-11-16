import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { studentInclude, toStudent } from '@/server/serializers';

type Params = { id: string };

// One college's students, newest in it first.
export const GET = route<Params>(
  async (_req, { params }) => {
    const rows = await prisma.user.findMany({ where: { collegeId: params.id, role: 'student' }, include: studentInclude, orderBy: { collegeJoinedAt: 'desc' } });
    return rows.map(toStudent);
  },
  { roles: ['admin'] }
);
