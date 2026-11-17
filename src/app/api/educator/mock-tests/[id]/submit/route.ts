import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';
import { assertPublishable, sectionList } from '@/server/mockTests';
import { heldLive } from '@/server/testReview';

// Sends a draft (or a working copy of changes) to the admins. It must be complete enough to publish.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const test = await prisma.mockTest.findFirst({ where: { id: params.id, educatorId: educatorIdFor(caller, req) } });
    if (!test) throw new ApiError(404, 'Mock test not found');
    if (test.isPublished) throw new ApiError(409, 'This test is already published. Use Make changes to propose edits.');
    if (test.review === 'submitted') throw new ApiError(409, 'This test is already waiting for review');
    if (await heldLive(test.revisionOfId ?? test.id)) throw new ApiError(409, 'This test is scheduled as a live test, so it can’t change until that ends.');
    await assertPublishable(test.id, sectionList(test.sections));
    await prisma.mockTest.update({ where: { id: test.id }, data: { review: 'submitted', reviewNote: '', reviewAt: new Date() } });
  },
  { roles: ['educator'] }
);
