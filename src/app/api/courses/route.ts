import { prisma } from '@/server/db';
import { assertOwner, parseBody, route, searchParams } from '@/server/guard';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';

// Signed-out visitors and students only ever see published courses;
// instructors also see their own drafts, admins see everything.
export const GET = route(
  async (req, { caller }) => {
    const params = searchParams(req);
    const educatorId = params.get('educatorId') || undefined;
    const search = params.get('search')?.trim();
    const publishedOnly = params.get('published') === 'true';
    const visibility =
      publishedOnly || !caller || caller.role === 'student'
        ? { isPublished: true }
        : caller.role === 'instructor'
          ? { OR: [{ isPublished: true }, { educatorId: caller.id }] }
          : {};
    const rows = await prisma.course.findMany({
      where: {
        AND: [visibility, educatorId ? { educatorId } : {}, search ? { courseTitle: { contains: search, mode: 'insensitive' } } : {}],
      },
      include: courseInclude,
      orderBy: { createdAt: 'asc' },
    });
    return toCourses(rows, caller);
  },
  { public: true }
);

export const POST = route(
  async (req, { caller }) => {
    const input = await parseBody(req, courseInput);
    assertOwner(caller, input.educatorId);
    const row = await prisma.course.create({ data: input, include: courseInclude });
    return toCourse(row, true);
  },
  { roles: ['instructor', 'admin'] }
);
