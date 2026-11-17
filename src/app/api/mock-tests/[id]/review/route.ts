import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { courseReviewInput } from '@/server/schemas';
import { applyRevision } from '@/server/testReview';

// An admin acting on an educator's submission: "return" sends it back with a note; "apply" puts a
// working copy's changes into the published test it changes. A submitted draft is approved by
// publishing it from the test editor (PATCH /api/mock-tests/[id]).
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const input = await parseBody(req, courseReviewInput);
    const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id } });
    if (test.review !== 'submitted') throw new ApiError(409, 'This test isn’t waiting for review');
    if (input.action === 'return') {
      await prisma.mockTest.update({ where: { id: test.id }, data: { review: 'returned', reviewNote: input.note, reviewAt: new Date() } });
      return { _id: test.id };
    }
    return { _id: await applyRevision(test.id) };
  },
  { roles: ['admin'] }
);
