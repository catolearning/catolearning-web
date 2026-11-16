import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { collegeStudentsRemove } from '@/server/schemas';

type Params = { id: string };

// Takes students out of this college (their accounts stay, in no college).
export const POST = route<Params>(
  async (req, { params }) => {
    const { studentIds } = await parseBody(req, collegeStudentsRemove);
    const college = await prisma.college.findUniqueOrThrow({ where: { id: params.id }, select: { name: true } });
    const { count } = await prisma.user.updateMany({ where: { id: { in: studentIds }, collegeId: params.id }, data: { collegeId: null, collegeJoinedAt: null } });
    return { name: college.name, removed: count };
  },
  { roles: ['admin'] }
);
