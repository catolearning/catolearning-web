import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';

// Takes a submission back before an admin acts on it, so the educator can edit again.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const test = await prisma.mockTest.findFirst({ where: { id: params.id, educatorId: educatorIdFor(caller, req) } });
    if (!test) throw new ApiError(404, 'Mock test not found');
    if (test.review !== 'submitted') throw new ApiError(409, 'This test isn’t waiting for review');
    await prisma.mockTest.update({ where: { id: test.id }, data: { review: 'none', reviewAt: null } });
  },
  { roles: ['educator'] }
);
