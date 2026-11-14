import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { checkLiveTest, listLiveTests } from '@/server/liveTests';
import { liveTestBulkInput } from '@/server/schemas';

const DAY_MS = 24 * 60 * 60 * 1000;

// Schedules several live tests of a live series at once: the first at `firstStartsAt`, then one every
// `everyDays` days at the same time, titled "<titlePrefix> <n>". All or nothing.
export const POST = route(
  async (req, { caller }) => {
    const input = await parseBody(req, liveTestBulkInput);
    if (new Set(input.testIds).size !== input.testIds.length) throw new ApiError(400, 'A test is picked twice');
    const plan = input.testIds.map((testId, i) => ({
      testId,
      liveSeriesId: input.liveSeriesId,
      title: `${input.titlePrefix} ${input.firstNumber + i}`,
      startsAt: new Date(input.firstStartsAt.getTime() + i * input.everyDays * DAY_MS),
      entryMinutes: input.entryMinutes,
      isFree: input.isFree,
      isPublished: input.isPublished,
    }));
    for (const live of plan) await checkLiveTest(live);
    const ids = await prisma.$transaction(plan.map((data) => prisma.liveTest.create({ data, select: { id: true } })));
    const all = await listLiveTests(caller);
    return all.filter((l) => ids.some((x) => x.id === l._id));
  },
  { roles: ['admin'] }
);
