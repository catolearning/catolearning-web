import { prisma } from '@/server/db';
import { parseBody, route, searchParams } from '@/server/guard';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';

// Signed-out visitors and students only ever see published courses; admins
// see drafts too.
export const GET = route(
  async (req, { caller }) => {
    const params = searchParams(req);
    const educatorId = params.get('educatorId') || undefined;
    const search = params.get('search')?.trim();
    const publishedOnly = params.get('published') === 'true' || caller?.role !== 'admin';
    const rows = await prisma.course.findMany({
      where: {
        AND: [
          publishedOnly ? { isPublished: true } : {},
          educatorId ? { educatorId } : {},
          // SQLite's LIKE already ignores case (for ASCII), so no `mode` is needed.
          search ? { courseTitle: { contains: search } } : {},
        ],
      },
      include: courseInclude,
      orderBy: { createdAt: 'asc' },
    });
    return toCourses(rows, caller);
  },
  { public: true }
);

export const POST = route(
  async (req) => {
    const input = await parseBody(req, courseInput);
    const row = await prisma.course.create({ data: input, include: courseInclude });
    return toCourse(row, true);
  },
  { roles: ['admin'] }
);
