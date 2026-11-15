import { ApiError } from '@/api/errors';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import type { SeriesLiveRank } from '@/features/tests/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { seriesLiveRankings } from '@/server/liveTests';
import { toSeriesLiveEntries } from '@/server/serializers';

type Params = { id: string };

const TOP = 10;

// A live test series' overall live rank: everyone's live scores across its live tests that have ended, added
// up, with the caller's own row. Names show as "First L." like the other rank lists.
export const GET = route<Params>(async (_req, { params, caller }): Promise<SeriesLiveRank> => {
  const series = await prisma.liveSeries.findUnique({ where: { id: params.id }, select: { id: true, isPublished: true } });
  if (!series || (!series.isPublished && !isContentAdmin(caller, TEST_PAGES))) throw new ApiError(404, 'Live test series not found');
  const { rows, ended, totalMarks } = await seriesLiveRankings(series.id);
  const mine = rows.find((r) => r.userId === caller!.id);
  const shown = [...rows.slice(0, TOP), ...(mine && mine.rank > TOP ? [mine] : [])];
  const users = new Map((await prisma.user.findMany({ where: { id: { in: shown.map((r) => r.userId) } }, select: { id: true, name: true, image: true } })).map((u) => [u.id, u]));
  const entries = toSeriesLiveEntries(shown, users);
  const meEntry = mine ? entries.find((e) => e.student._id === caller!.id)! : null;
  return { top: entries.slice(0, TOP), me: meEntry, rankedCount: rows.length, endedCount: ended, totalMarks };
});
