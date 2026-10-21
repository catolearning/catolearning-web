import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';

type Params = { id: string };

// Drafts 404 for anyone but admins. The frontend treats null as "no such
// course".
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.course.findUnique({ where: { id: params.id }, include: courseInclude });
    if (!row || (!row.isPublished && caller?.role !== 'admin')) return null;
    return (await toCourses([row], caller))[0];
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, courseInput);
    const row = await prisma.course.update({ where: { id: params.id }, data: input, include: courseInclude });
    return toCourse(row, true);
  },
  { roles: ['admin'] }
);

export const DELETE = route<Params>(
  async (_req, { params }) => {
    await prisma.course.delete({ where: { id: params.id } });
  },
  { roles: ['admin'] }
);
