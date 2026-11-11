import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { courseSlug, courseWhere } from '@/server/courseSlug';
import { prisma } from '@/server/db';
import { withCurrentFileSettings } from '@/server/fileLibrary';
import { withCurrentVideoSettings } from '@/server/library';
import { parseBody, route } from '@/server/guard';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';
import { binCourse } from '@/server/bin';

type Params = { id: string };

// Drafts 404 for anyone but admins; coming-soon courses are public (checkout still refuses them). The frontend treats null as "no such
// course". `id` may also be the course's slug: course pages are /course/<slug>.
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.course.findUnique({ where: await courseWhere(params.id), include: courseInclude });
    if (!row || (!row.isPublished && !row.isComingSoon && caller?.role !== 'admin')) return null;
    return (await toCourses([row], caller))[0];
  },
  { public: true },
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, courseInput);
    const current = await prisma.course.findUniqueOrThrow({
      where: { id: params.id },
      select: { id: true, slug: true, isPublished: true, isComingSoon: true },
    });
    const slug = await courseSlug(input, current);
    const courseContent = await withCurrentFileSettings(await withCurrentVideoSettings(input.courseContent));
    const row = await prisma.course.update({
      where: { id: params.id },
      data: { ...input, slug, courseContent: courseContent as unknown as Prisma.InputJsonValue },
      include: courseInclude,
    });
    return toCourse(row, true);
  },
  { roles: ['admin'] },
);

// Deleting would cascade to enrollments and progress, so a course students
// paid for can only be unpublished.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    const enrolled = await prisma.enrollment.count({ where: { courseId: params.id } });
    if (enrolled) throw new ApiError(409, `${enrolled} student(s) are enrolled in this course. Unpublish it instead of deleting it`);
    // To the Bin, restorable for BIN_DAYS.
    return binCourse(params.id, caller);
  },
  { roles: ['admin'] },
);
