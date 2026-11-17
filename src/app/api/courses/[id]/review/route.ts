import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { courseReviewInput } from '@/server/schemas';
import { courseInclude, toCourse } from '@/server/serializers';
import { courseFieldsFrom, pendingEditOf, reviewCleared } from '@/server/courseReview';

// An admin acting on an educator's submission. "return" sends it back with a note (the educator can
// edit again); "apply" puts a listed course's proposed edits live. A submitted draft is approved by
// publishing it from the course editor (PATCH /api/courses/[id]).
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const input = await parseBody(req, courseReviewInput);
    const course = await prisma.course.findUniqueOrThrow({ where: { id: params.id } });
    if (input.action === 'return') {
      if (course.review !== 'submitted') throw new ApiError(409, 'This course isn’t waiting for review');
      const row = await prisma.course.update({
        where: { id: course.id },
        data: { review: 'returned', reviewNote: input.note, reviewAt: new Date() },
        include: courseInclude,
      });
      return toCourse(row, true, true);
    }
    const edit = pendingEditOf(course.pendingEdit);
    if (!edit) throw new ApiError(409, 'There are no proposed changes to apply');
    const row = await prisma.course.update({ where: { id: course.id }, data: { ...(await courseFieldsFrom(edit)), ...reviewCleared }, include: courseInclude });
    return toCourse(row, true, true);
  },
  { roles: ['admin'] }
);
