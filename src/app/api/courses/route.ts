import type { Prisma } from '@/generated/prisma/client';
import { courseSlug } from '@/server/courseSlug';
import { prisma } from '@/server/db';
import { withCurrentFileSettings } from '@/server/fileLibrary';
import { withCurrentVideoSettings } from '@/server/library';
import { parseBody, route, searchParams } from '@/server/guard';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';

// Signed-out visitors and students only ever see published and coming-soon
// courses (those last); admins see drafts too.
export const GET = route(
  async (req, { caller }) => {
    const params = searchParams(req);
    const educatorId = params.get('educatorId') || undefined;
    const search = params.get('search')?.trim();
    const listedOnly = params.get('published') === 'true' || caller?.role !== 'admin';
    const rows = await prisma.course.findMany({
      where: {
        AND: [
          listedOnly ? { OR: [{ isPublished: true }, { isComingSoon: true }] } : {},
          educatorId ? { educatorId } : {},
          // SQLite's LIKE already ignores case (for ASCII), so no `mode` is needed.
          search ? { courseTitle: { contains: search } } : {},
        ],
      },
      include: courseInclude,
      orderBy: listedOnly ? [{ isComingSoon: 'asc' }, { createdAt: 'asc' }] : { createdAt: 'asc' },
    });
    return toCourses(rows, caller);
  },
  { public: true },
);

export const POST = route(
  async (req) => {
    const input = await parseBody(req, courseInput);
    const slug = await courseSlug(input);
    const courseContent = await withCurrentFileSettings(await withCurrentVideoSettings(input.courseContent));
    const row = await prisma.course.create({
      data: { ...input, slug, courseContent: courseContent as unknown as Prisma.InputJsonValue },
      include: courseInclude,
    });
    return toCourse(row, true);
  },
  { roles: ['admin'] },
);
