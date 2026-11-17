import type { Prisma } from '@/generated/prisma/client';
import { COURSE_PAGES, isContentAdmin } from '@/server/permissions';
import { courseSlug } from '@/server/courseSlug';
import { prisma } from '@/server/db';
import { withCurrentFileSettings } from '@/server/fileLibrary';
import { withCurrentVideoSettings } from '@/server/library';
import { parseBody, route, searchParams } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';
import { setCoEducators } from '@/server/coEducators';
import { assertApprovedMedia } from '@/server/courseReview';

// Signed-out visitors and students only ever see published and coming-soon
// courses (those last); admins see drafts too.
export const GET = route(
  async (req, { caller }) => {
    const params = searchParams(req);
    const educatorId = params.get('educatorId') || undefined;
    const search = params.get('search')?.trim();
    const listedOnly = params.get('published') === 'true' || !isContentAdmin(caller, COURSE_PAGES);
    const load = () => prisma.course.findMany({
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
    // The listed courses are the same rows for everyone; searches and the admin's list are read fresh.
    const rows = listedOnly && !search ? await cachedPublic(`courses:${educatorId ?? ''}`, load) : await load();
    return toCourses(rows, caller);
  },
  { public: true },
);

export const POST = route(
  async (req) => {
    const { coEducatorIds, ...input } = await parseBody(req, courseInput);
    const slug = await courseSlug(input);
    await assertApprovedMedia(input.courseContent);
    const courseContent = await withCurrentFileSettings(await withCurrentVideoSettings(input.courseContent));
    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.course.create({ data: { ...input, slug, courseContent: courseContent as unknown as Prisma.InputJsonValue } });
      await setCoEducators(tx, created.id, input.educatorId, coEducatorIds);
      return tx.course.findUniqueOrThrow({ where: { id: created.id }, include: courseInclude });
    });
    return toCourse(row, true, true);
  },
  { roles: ['admin'] },
);
