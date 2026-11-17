import { ApiError } from '@/api/errors';
import type { Module } from '@/features/courses/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorCourseInput } from '@/server/schemas';
import { courseSlug } from '@/server/courseSlug';
import { assertApprovedMedia, assertEducatorMedia, courseFieldsFrom, isListed, pendingEditOf } from '@/server/courseReview';
import { educatorIdFor } from '@/server/educatorScope';
import { courseMediaIds } from '@/server/educatorMedia';
import { educatorCourseOf, ownCourseRow } from '@/server/educatorCourses';

type Params = { id: string };

export const GET = route<Params>(async (req, { params, caller }) => educatorCourseOf(params.id, educatorIdFor(caller, req)), { roles: ['educator', 'admin'] });

// Saving: a draft is changed in place (students can't see it); a listed course's changes wait in
// pendingEdit until an admin applies them. Nothing can change while it's waiting for review.
export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const course = await ownCourseRow(params.id, educatorId);
    if (course.review === 'submitted') throw new ApiError(409, 'This course is waiting for review. Withdraw it to make changes.');
    const { baseVersion, ...input } = await parseBody(req, educatorCourseInput);
    // A co-educator (or an admin) saved since this educator opened it: don't overwrite their work.
    if (baseVersion && baseVersion !== course.updatedAt.toISOString()) {
      throw new ApiError(409, 'Someone else saved this course after you opened it. Reload to see their changes; your edits are kept in this browser.');
    }
    assertEducatorMedia(input.courseContent, await courseMediaIds(course.id, educatorId), course.courseContent as unknown as Module[], pendingEditOf(course.pendingEdit)?.courseContent);
    await assertApprovedMedia(input.courseContent);
    if (isListed(course)) {
      await prisma.course.update({ where: { id: course.id }, data: { pendingEdit: input as unknown as Prisma.InputJsonValue } });
    } else {
      const slug = await courseSlug({ courseTitle: input.courseTitle }, course);
      await prisma.course.update({ where: { id: course.id }, data: { ...(await courseFieldsFrom(input)), slug } });
    }
    return educatorCourseOf(course.id, educatorId);
  },
  { roles: ['educator'] }
);
