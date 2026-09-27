import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { assertOwner, isOwner, parseBody, route } from '@/server/guard';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';

type Params = { id: string };

// Drafts 404 for anyone but their educator and admins. The frontend treats
// null as "no such course".
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.course.findUnique({ where: { id: params.id }, include: courseInclude });
    if (!row || (!row.isPublished && !isOwner(caller, row.educatorId))) return null;
    return (await toCourses([row], caller))[0];
  },
  { public: true }
);

async function ownedCourse(id: string, caller: Parameters<typeof assertOwner>[0]) {
  const course = await prisma.course.findUnique({ where: { id }, select: { educatorId: true } });
  if (!course) throw new ApiError(404, 'course not found');
  assertOwner(caller, course.educatorId);
}

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    await ownedCourse(params.id, caller);
    const input = await parseBody(req, courseInput);
    assertOwner(caller, input.educatorId);
    const row = await prisma.course.update({ where: { id: params.id }, data: input, include: courseInclude });
    return toCourse(row, true);
  },
  { roles: ['instructor', 'admin'] }
);

export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    await ownedCourse(params.id, caller);
    await prisma.course.delete({ where: { id: params.id } });
  },
  { roles: ['instructor', 'admin'] }
);
