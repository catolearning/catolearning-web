import { ApiError } from '@/api/errors';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import type { Leaderboard } from '@/features/tests/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { liveRankings, liveTimes } from '@/server/liveTests';
import { cachedMockTest } from '@/server/mockTestCache';
import { percentileOf, sectionList, totalMarks } from '@/server/mockTests';
import { toLeaderboardEntries } from '@/server/serializers';

type Params = { id: string };

const TOP = 10;

// The live rank list, once the live test has ended: the top students and where the caller stands.
export const GET = route<Params>(async (_req, { params, caller }): Promise<Leaderboard> => {
  const live = await prisma.liveTest.findUnique({ where: { id: params.id } });
  const test = live && (await cachedMockTest(live.testId));
  if (!live || !test || (!live.isPublished && !isContentAdmin(caller, TEST_PAGES))) throw new ApiError(404, 'Live test not found');
  const marks = totalMarks(sectionList(test.sections), test.questions);
  if (Date.now() < liveTimes(live, test.durationMinutes).endsAt) return { top: [], me: null, rankedCount: 0, totalMarks: marks };
  const ranked = await liveRankings(live.id);
  const mine = ranked.find((r) => r.userId === caller!.id);
  const shown = [...ranked.slice(0, TOP), ...(mine && mine.rank > TOP ? [mine] : [])];
  const users = await prisma.user.findMany({ where: { id: { in: shown.map((r) => r.userId) } }, select: { id: true, name: true, image: true } });
  const entries = toLeaderboardEntries(shown, new Map(users.map((u) => [u.id, u])));
  const meEntry = mine ? entries.find((e) => e.student._id === caller!.id)! : null;
  return { top: entries.slice(0, TOP), me: meEntry && { ...meEntry, percentile: percentileOf(ranked, meEntry.score) }, rankedCount: ranked.length, totalMarks: marks };
});
