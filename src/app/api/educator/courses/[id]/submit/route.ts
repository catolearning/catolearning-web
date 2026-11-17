import { ApiError } from '@/api/errors';
import type { Module } from '@/features/courses/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { isListed, pendingEditOf } from '@/server/courseReview';
import { educatorIdFor } from '@/server/educatorScope';
import { educatorCourseOf, ownCourseRow } from '@/server/educatorCourses';

const lessonCount = (content: Module[]) => content.reduce((n, m) => n + m.moduleContent.reduce((k, s) => k + s.submoduleContent.length, 0), 0);

// Sends the course (a draft, or a listed course's changes) to the admins for review. Saving comes first.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const course = await ownCourseRow(params.id, educatorId);
    if (course.review === 'submitted') throw new ApiError(409, 'This course is already waiting for review');
    if (isListed(course)) {
      if (!pendingEditOf(course.pendingEdit)) throw new ApiError(400, 'Make and save your changes first, then submit them');
    } else if (!lessonCount(course.courseContent as unknown as Module[])) {
      throw new ApiError(400, 'Add at least one lesson before submitting the course');
    }
    await prisma.course.update({ where: { id: course.id }, data: { review: 'submitted', reviewNote: '', reviewAt: new Date() } });
    return educatorCourseOf(course.id, educatorId);
  },
  { roles: ['educator'] }
);
