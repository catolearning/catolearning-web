import { ApiError } from '@/api/errors';
import { COURSE_PAGES, isContentAdmin } from '@/server/permissions';
import type { Prisma } from '@/generated/prisma/client';
import { courseSlug, courseWhere } from '@/server/courseSlug';
import { prisma } from '@/server/db';
import { withCurrentFileSettings } from '@/server/fileLibrary';
import { withCurrentVideoSettings } from '@/server/library';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { courseInput } from '@/server/schemas';
import { courseInclude, toCourse, toCourses } from '@/server/serializers';
import { binCourse } from '@/server/bin';
import { listTestSeries } from '@/server/testSeries';
import { assertApprovedMedia, isListed, reviewCleared } from '@/server/courseReview';
import { setCoEducators } from '@/server/coEducators';

type Params = { id: string };

// Drafts 404 for anyone but admins; coming-soon courses are public (checkout still refuses them). The frontend treats null as "no such
// course". `id` may also be the course's slug: course pages are /course/<slug>.
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const load = async () => prisma.course.findUnique({ where: await courseWhere(params.id), include: courseInclude });
    // Admins and educators edit drafts, so they read fresh; everyone else shares the row (links are still signed per caller below).
    const fresh = isContentAdmin(caller, COURSE_PAGES) || caller?.role === 'educator';
    const row = fresh ? await load() : await cachedPublic(`course:${params.id}`, load);
    // An educator can open the drafts they teach (to preview them in the player).
    const ownDraft =
      caller?.role === 'educator' && Boolean(row) && (row!.educatorId === caller.educatorId || row!.coEducators.some((c) => c.educatorId === caller.educatorId));
    if (!row || (!row.isPublished && !row.isComingSoon && !isContentAdmin(caller, COURSE_PAGES) && !ownDraft)) return null;
    // The published test series this course comes with, for "This course includes" (public data, cached).
    const series = (await listTestSeries(null)).filter((s) => s.courseIds.includes(row.id) && s.tests.length);
    const [course] = await toCourses([row], caller);
    return { ...course, includedSeries: series.map((s) => ({ _id: s._id, title: s.title, slug: s.slug, testCount: s.tests.length })) };
  },
  { public: true },
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { coEducatorIds, ...input } = await parseBody(req, courseInput);
    const current = await prisma.course.findUniqueOrThrow({
      where: { id: params.id },
      select: { id: true, slug: true, isPublished: true, isComingSoon: true },
    });
    const slug = await courseSlug(input, current);
    await assertApprovedMedia(input.courseContent);
    const courseContent = await withCurrentFileSettings(await withCurrentVideoSettings(input.courseContent));
    // Publishing (or listing) an educator's draft is the admin's approval: its review is done.
    const approved = !isListed(current) && isListed(input);
    const row = await prisma.$transaction(async (tx) => {
      await setCoEducators(tx, params.id, input.educatorId, coEducatorIds);
      return tx.course.update({
        where: { id: params.id },
        data: { ...input, slug, courseContent: courseContent as unknown as Prisma.InputJsonValue, ...(approved && reviewCleared) },
        include: courseInclude,
      });
    });
    return toCourse(row, true, true);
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
