import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorInput } from '@/server/schemas';
import { educatorInclude, toEducator } from '@/server/serializers';
import { binEducator } from '@/server/bin';

type Params = { id: string };

export const GET = route<Params>(
  async (_req, { params }) => {
    const row = await prisma.educator.findUnique({ where: { id: params.id }, include: educatorInclude });
    return row ? toEducator(row) : null;
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { imageUrl, ...input } = await parseBody(req, educatorInput.partial());
    const row = await prisma.educator.update({ where: { id: params.id }, data: { ...input, image: imageUrl }, include: educatorInclude });
    return toEducator(row);
  },
  { roles: ['admin'] }
);

// Their courses must be reassigned first.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    const courses = await prisma.course.count({ where: { educatorId: params.id } });
    if (courses) throw new ApiError(409, `Reassign this educator's ${courses} course(s) before deleting them`);
    return binEducator(params.id, caller);
  },
  { roles: ['admin'] }
);
