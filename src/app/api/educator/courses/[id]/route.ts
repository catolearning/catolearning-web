import { ApiError } from '@/api/errors';
import type { Module } from '@/features/courses/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorCourseInput } from '@/server/schemas';
import { courseSlug } from '@/server/courseSlug';
import { assertEducatorMedia, courseFieldsFrom, isListed, pendingEditOf } from '@/server/courseReview';
import { educatorIdFor } from '@/server/educatorScope';
import { ownMediaIds } from '@/server/educatorMedia';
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
    const input = await parseBody(req, educatorCourseInput);
    assertEducatorMedia(input.courseContent, await ownMediaIds(educatorId), course.courseContent as unknown as Module[], pendingEditOf(course.pendingEdit)?.courseContent);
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
