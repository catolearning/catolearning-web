import { ApiError } from '@/api/errors';
import { binLiveTest } from '@/server/bin';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { checkLiveTest, listLiveTests } from '@/server/liveTests';
import { liveTestPatch } from '@/server/schemas';

type Params = { id: string };

// Null when there's no such live test (or it isn't published, for the public).
export const GET = route<Params>(async (_req, { params, caller }) => (await listLiveTests(caller, params.id))[0] ?? null, { public: true });

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const input = await parseBody(req, liveTestPatch);
    const current = await prisma.liveTest.findUniqueOrThrow({ where: { id: params.id } });
    // Once students have taken it, its test and timing are fixed (their results depend on them).
    const taken = await prisma.testAttempt.count({ where: { liveTestId: params.id } });
    if (taken && ((input.testId && input.testId !== current.testId) || (input.startsAt && input.startsAt.getTime() !== current.startsAt.getTime()))) {
      throw new ApiError(409, 'Students have already taken this live test, so its test and start time can’t change');
    }
    await checkLiveTest(
      {
        testId: input.testId ?? current.testId,
        startsAt: input.startsAt ?? current.startsAt,
        isPublished: input.isPublished ?? current.isPublished,
        liveSeriesId: input.liveSeriesId !== undefined ? input.liveSeriesId : current.liveSeriesId,
      },
      current
    );
    await prisma.liveTest.update({ where: { id: params.id }, data: input });
    return (await listLiveTests(caller, params.id))[0];
  },
  { roles: ['admin'] }
);

// To the Bin with its registrations; its attempts stay with their students and link back on restore.
export const DELETE = route<Params>(async (_req, { params, caller }) => binLiveTest(params.id, caller), { roles: ['admin'] });
