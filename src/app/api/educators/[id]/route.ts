import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorInput } from '@/server/schemas';
import { educatorInclude, toEducator } from '@/server/serializers';

type Params = { id: string };

export const GET = route<Params>(
  async (_req, { params }) => {
    const row = await prisma.user.findFirst({ where: { id: params.id, role: 'instructor' }, include: educatorInclude });
    return row ? toEducator(row) : null;
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { imageUrl, ...input } = await parseBody(req, educatorInput.partial());
    const row = await prisma.user.update({ where: { id: params.id, role: 'instructor' }, data: { ...input, image: imageUrl }, include: educatorInclude });
    return toEducator(row);
  },
  { roles: ['admin'] }
);

// Their courses must be reassigned first; libraries and videos go with them.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    const courses = await prisma.course.count({ where: { educatorId: params.id } });
    if (courses) throw new ApiError(409, `Reassign this educator's ${courses} course(s) before deleting them`);
    await prisma.user.delete({ where: { id: params.id, role: 'instructor' } });
  },
  { roles: ['admin'] }
);
