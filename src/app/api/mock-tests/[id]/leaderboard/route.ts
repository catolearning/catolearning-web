import { ApiError } from '@/api/errors';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { cachedMockTest } from '@/server/mockTestCache';
import { percentileOf, rankings, sectionList, totalMarks } from '@/server/mockTests';
import { toLeaderboardEntries } from '@/server/serializers';
import { liveReserving } from '@/server/liveTests';

type Params = { id: string };

const TOP = 10;

// Top students by their first attempt, plus where the caller stands.
export const GET = route<Params>(async (_req, { params, caller }) => {
  const test = await cachedMockTest(params.id);
  if (!test || (!test.isPublished && !isContentAdmin(caller, TEST_PAGES))) throw new ApiError(404, 'Mock test not found');
  // While a live run of this test is on, its scores stay hidden until results open for everyone.
  if (await liveReserving(test.id)) return { top: [], me: null, rankedCount: 0, totalMarks: totalMarks(sectionList(test.sections), test.questions) };
  const ranked = await rankings(test.id);
  const mine = ranked.find((r) => r.userId === caller!.id);
  const shown = [...ranked.slice(0, TOP), ...(mine && mine.rank > TOP ? [mine] : [])];
  const users = await prisma.user.findMany({ where: { id: { in: shown.map((r) => r.userId) } }, select: { id: true, name: true, image: true } });
  const entries = toLeaderboardEntries(shown, new Map(users.map((u) => [u.id, u])));
  const meEntry = mine ? entries.find((e) => e.student._id === caller!.id)! : null;
  return {
    top: entries.slice(0, TOP),
    me: meEntry && { ...meEntry, percentile: percentileOf(ranked, meEntry.score) },
    rankedCount: ranked.length,
    totalMarks: totalMarks(sectionList(test.sections), test.questions),
  };
});
