import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { educatorIdFor } from '@/server/educatorScope';
import { educatorCourseOf, ownCourseRow } from '@/server/educatorCourses';

// Takes a submission back before an admin acts on it, so the educator can edit again.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const course = await ownCourseRow(params.id, educatorId);
    if (course.review !== 'submitted') throw new ApiError(409, 'This course isn’t waiting for review');
    await prisma.course.update({ where: { id: course.id }, data: { review: 'none', reviewAt: null } });
    return educatorCourseOf(course.id, educatorId);
  },
  { roles: ['educator'] }
);
