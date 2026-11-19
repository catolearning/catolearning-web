import 'server-only';
import { isContentAdmin, TEST_PAGES } from './permissions';
import { ApiError } from '@/api/errors';
import type { LiveTest } from '@/generated/prisma/client';
import { prisma } from './db';
import type { Caller } from './guard';
import { assertCanTakeTest, ownedLiveSeriesIds } from './mockTestAccess';
import { cachedMockTest } from './mockTestCache';
import { orderQuestions, sectionList, totalMarks as marksOf, type RankedAttempt } from './mockTests';
import { cachedPublic } from './publicCache';
import { LIST_ORDER } from './listOrder';

// Live mock tests, held like the real exam (see the LiveTest model). Everything here keys off the
// start time and the test's duration, so there's no cron job: the state is worked out per request.

const MINUTE = 60_000;

/** When entry closes and when the live test ends (everyone's deadline, and when results open). */
export function liveTimes(live: Pick<LiveTest, 'startsAt' | 'entryMinutes'>, durationMinutes: number) {
  const startsAt = live.startsAt.getTime();
  return { startsAt, entryClosesAt: startsAt + live.entryMinutes * MINUTE, endsAt: startsAt + durationMinutes * MINUTE };
}

/** Published live tests (cached like other public rows; any admin write clears it). */
export const publishedLiveTests = () => cachedPublic('liveTests', () => prisma.liveTest.findMany({ where: { isPublished: true }, orderBy: { startsAt: 'asc' } }));

/** A live test that's scheduled, running or not long over reserves its test: no practice starts. */
export async function liveReserving(testId: string, now = Date.now()) {
  for (const live of await publishedLiveTests()) {
    if (live.testId !== testId) continue;
    const test = await cachedMockTest(testId);
    if (test && now < liveTimes(live, test.durationMinutes).endsAt) return live;
  }
  return null;
}

/** The end of the live test an attempt belongs to, or null (not live, or the live test is gone). */
export async function liveEndOf(liveTestId: string | null) {
  if (!liveTestId) return null;
  const live = (await publishedLiveTests()).find((l) => l.id === liveTestId) ?? (await prisma.liveTest.findUnique({ where: { id: liveTestId } }));
  if (!live) return null;
  const test = await cachedMockTest(live.testId);
  return test ? liveTimes(live, test.durationMinutes).endsAt : null;
}

/**
 * Starts (or resumes) the caller's attempt in a live test. Entry is open from the start until the
 * entry window closes; everyone's deadline is the live test's end, so late joiners lose the minutes
 * they missed. One attempt per student per live test.
 */
export async function startLiveAttempt(caller: Caller, liveTestId: string) {
  const live = await prisma.liveTest.findUnique({ where: { id: liveTestId } });
  if (!live || (!live.isPublished && !isContentAdmin(caller, TEST_PAGES))) throw new ApiError(404, 'Live test not found');
  const test = await cachedMockTest(live.testId);
  if (!test) throw new ApiError(404, 'Mock test not found');
  const existing = await prisma.testAttempt.findFirst({ where: { liveTestId, userId: caller.id }, select: { id: true, submittedAt: true } });
  if (existing?.submittedAt) throw new ApiError(409, 'You have already taken this live test. Results open when it ends');
  if (existing) return { open: existing.id, test, live };

  const now = Date.now();
  const times = liveTimes(live, test.durationMinutes);
  if (now < times.startsAt) throw new ApiError(409, 'This live test has not started yet');
  if (now > times.entryClosesAt) throw new ApiError(409, 'Entry to this live test has closed');
  if (!orderQuestions(test.questions, sectionList(test.sections)).length) throw new ApiError(409, 'This test has no questions yet');
  // Not free: a live test of a live series is for that live series' owners; a one-off follows its test's series.
  if (!live.isFree && !isContentAdmin(caller, TEST_PAGES)) {
    const liveSeries = live.liveSeriesId ? await prisma.liveSeries.findUnique({ where: { id: live.liveSeriesId } }) : null;
    if (liveSeries) {
      if (!(await ownedLiveSeriesIds(caller.id, [liveSeries])).size) throw new ApiError(402, `This live test is for students who have ${liveSeries.title}`);
    } else await assertCanTakeTest(caller, test.id);
  }
  return { open: null, test, live, deadline: new Date(times.endsAt) };
}

// The live rank list: one attempt per student, score first, then time. Cached briefly, as a whole
// room reads it the moment results open.
const RANK_TTL_MS = 15_000;
const liveRanks = new Map<string, { at: number; value: Promise<RankedAttempt[]> }>();

export function liveRankings(liveTestId: string): Promise<RankedAttempt[]> {
  const hit = liveRanks.get(liveTestId);
  if (hit && Date.now() - hit.at < RANK_TTL_MS) return hit.value;
  const value = prisma.testAttempt
    .findMany({ where: { liveTestId, submittedAt: { not: null } }, select: { id: true, userId: true, score: true, startedAt: true, submittedAt: true } })
    .then((rows) => {
      const sorted = rows
        .map((a) => ({
          attemptId: a.id,
          userId: a.userId,
          score: a.score ?? 0,
          timeTakenSeconds: Math.max(0, Math.round((a.submittedAt!.getTime() - a.startedAt.getTime()) / 1000)),
          rank: 0,
        }))
        .sort((a, b) => b.score - a.score || a.timeTakenSeconds - b.timeTakenSeconds);
      sorted.forEach((e, i) => {
        const prev = sorted[i - 1];
        e.rank = prev && prev.score === e.score && prev.timeTakenSeconds === e.timeTakenSeconds ? prev.rank : i + 1;
      });
      return sorted;
    });
  liveRanks.set(liveTestId, { at: Date.now(), value });
  value.catch(() => liveRanks.delete(liveTestId));
  return value;
}

/** Live tests as the API returns them, soonest first. The public sees published ones; admins all, with counts. */
export async function listLiveTests(caller: Caller | null, onlyId?: string) {
  const admin = isContentAdmin(caller, TEST_PAGES);
  let rows = admin ? await prisma.liveTest.findMany({ orderBy: { startsAt: 'asc' } }) : await publicLiveTests();
  if (onlyId) rows = rows.filter((r) => r.id === onlyId);
  const counts = admin && rows.length
    ? await Promise.all([
        prisma.liveRegistration.groupBy({ by: ['liveTestId'], where: { liveTestId: { in: rows.map((r) => r.id) } }, _count: true }),
        prisma.testAttempt.groupBy({ by: ['liveTestId'], where: { liveTestId: { in: rows.map((r) => r.id) } }, _count: true }),
      ])
    : null;
  const { mockTestInclude, toLiveTest, toMockTestSummary } = await import('./serializers');
  const [testRows, seriesRows] = await Promise.all([
    prisma.mockTest.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.testId))] } }, include: mockTestInclude }),
    prisma.liveSeries.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.liveSeriesId).filter((id) => id != null))] } }, select: { id: true, title: true, slug: true, price: true } }),
  ]);
  const tests = new Map(testRows.map((t) => [t.id, toMockTestSummary(t)]));
  const seriesById = new Map(seriesRows.map((s) => [s.id, { _id: s.id, title: s.title, slug: s.slug, isFree: s.price === 0 }]));
  // "Live test 3 of 10": numbered by start time among the series' live tests the caller can see.
  const all = onlyId ? (admin ? await prisma.liveTest.findMany({ orderBy: { startsAt: 'asc' } }) : await publicLiveTests()) : rows;
  const numberOf = (row: LiveTest) => {
    if (!row.liveSeriesId) return null;
    const siblings = all.filter((l) => l.liveSeriesId === row.liveSeriesId).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    return { index: siblings.findIndex((l) => l.id === row.id) + 1, total: siblings.length };
  };
  return rows.flatMap((row) => {
    const test = tests.get(row.testId);
    if (!test) return [];
    const extra = counts && {
      registeredCount: counts[0].find((c) => c.liveTestId === row.id)?._count ?? 0,
      attemptCount: counts[1].find((c) => c.liveTestId === row.id)?._count ?? 0,
    };
    return [toLiveTest(row, test, extra ?? undefined, (row.liveSeriesId && seriesById.get(row.liveSeriesId)) || null, numberOf(row))];
  });
}

/** The test must exist and have questions, and its live series exist; a published live test can't be moved into the past. */
export async function checkLiveTest(input: { testId: string; startsAt: Date; isPublished: boolean; liveSeriesId?: string | null }, current?: LiveTest) {
  const test = await cachedMockTest(input.testId);
  if (!test) throw new ApiError(400, 'That mock test no longer exists');
  if (input.liveSeriesId && !(await prisma.liveSeries.findUnique({ where: { id: input.liveSeriesId }, select: { id: true } }))) {
    throw new ApiError(400, 'That live test series no longer exists');
  }
  if (!orderQuestions(test.questions, sectionList(test.sections)).length) throw new ApiError(400, 'Add questions to the test before scheduling it live');
  const moved = !current || current.startsAt.getTime() !== input.startsAt.getTime();
  if (input.isPublished && moved && input.startsAt.getTime() < Date.now()) throw new ApiError(400, 'Pick a start time in the future');
}

// ---- A live series' overall live rank -------------------------------------------

export interface SeriesLiveRow {
  userId: string;
  score: number;
  testsTaken: number;
  timeTakenSeconds: number;
  rank: number;
}

/**
 * Everyone's live scores across a live series' live tests that have ended, added up: total score first,
 * then more tests taken, then less time. Cached briefly, like the live rank lists.
 */
const seriesRanks = new Map<string, { at: number; value: Promise<{ rows: SeriesLiveRow[]; ended: number; totalMarks: number }> }>();

export function seriesLiveRankings(seriesId: string) {
  const hit = seriesRanks.get(seriesId);
  if (hit && Date.now() - hit.at < RANK_TTL_MS) return hit.value;
  const value = (async () => {
    const now = Date.now();
    const lives = (await publishedLiveTests()).filter((l) => l.liveSeriesId === seriesId);
    const ended: LiveTest[] = [];
    let totalMarks = 0;
    for (const live of lives) {
      const test = await cachedMockTest(live.testId);
      if (!test || now < liveTimes(live, test.durationMinutes).endsAt) continue;
      ended.push(live);
      totalMarks += marksOf(sectionList(test.sections), test.questions);
    }
    const attempts = ended.length
      ? await prisma.testAttempt.findMany({
          where: { liveTestId: { in: ended.map((l) => l.id) }, submittedAt: { not: null } },
          select: { userId: true, score: true, startedAt: true, submittedAt: true },
        })
      : [];
    const byUser = new Map<string, SeriesLiveRow>();
    for (const a of attempts) {
      const row = byUser.get(a.userId) ?? { userId: a.userId, score: 0, testsTaken: 0, timeTakenSeconds: 0, rank: 0 };
      row.score += a.score ?? 0;
      row.testsTaken += 1;
      row.timeTakenSeconds += Math.max(0, Math.round((a.submittedAt!.getTime() - a.startedAt.getTime()) / 1000));
      byUser.set(a.userId, row);
    }
    const sorted = [...byUser.values()].sort((a, b) => b.score - a.score || b.testsTaken - a.testsTaken || a.timeTakenSeconds - b.timeTakenSeconds);
    sorted.forEach((r, i) => {
      const prev = sorted[i - 1];
      r.rank = prev && prev.score === r.score && prev.testsTaken === r.testsTaken && prev.timeTakenSeconds === r.timeTakenSeconds ? prev.rank : i + 1;
    });
    return { rows: sorted, ended: ended.length, totalMarks: Math.round(totalMarks * 100) / 100 };
  })();
  seriesRanks.set(seriesId, { at: Date.now(), value });
  value.catch(() => seriesRanks.delete(seriesId));
  return value;
}

// ---- Live test series (the product) --------------------------------------------

/** Published live series rows (cached like other public rows; any admin write clears it). */
export const publishedLiveSeries = () => cachedPublic('liveSeries', () => prisma.liveSeries.findMany({ where: { isPublished: true }, orderBy: LIST_ORDER }));

/** Live series as the API returns them: the public sees published ones; admins all, with counts. */
export async function listLiveSeries(caller: Caller | null, onlyId?: string) {
  const admin = isContentAdmin(caller, TEST_PAGES);
  let rows = admin ? await prisma.liveSeries.findMany({ orderBy: LIST_ORDER }) : await publishedLiveSeries();
  if (onlyId) rows = rows.filter((r) => r.id === onlyId);
  if (!rows.length) return [];
  const lives = (await listLiveTests(caller)).filter((l) => l.series && rows.some((r) => r.id === l.series!._id));
  const buyers = admin
    ? await prisma.payment.groupBy({ by: ['liveSeriesId'], where: { liveSeriesId: { in: rows.map((r) => r.id) }, status: 'paid' }, _count: true })
    : null;
  const { toLiveSeries } = await import('./serializers');
  return rows.map((row) =>
    toLiveSeries(
      row,
      lives.filter((l) => l.series!._id === row.id),
      buyers ? (buyers.find((b) => b.liveSeriesId === row.id)?._count ?? 0) : undefined
    )
  );
}

/** Its URL must be free; publishing needs at least one published live test in it. */
export async function checkLiveSeries(series: { slug: string; isPublished: boolean }, id: string | null) {
  const clash = await prisma.liveSeries.findUnique({ where: { slug: series.slug }, select: { id: true } });
  if (clash && clash.id !== id) throw new ApiError(409, `Another live test series already uses the URL ${series.slug}`);
  if (series.isPublished && id && !(await prisma.liveTest.count({ where: { liveSeriesId: id, isPublished: true } }))) {
    throw new ApiError(400, 'Schedule and publish a live test in it before publishing the live series');
  }
}

/**
 * What the public sees: published live tests, minus those of a live series that isn't published
 * yet (they belong to a product not on sale).
 */
async function publicLiveTests() {
  const [lives, series] = await Promise.all([publishedLiveTests(), publishedLiveSeries()]);
  const shown = new Set(series.map((s) => s.id));
  return lives.filter((l) => !l.liveSeriesId || shown.has(l.liveSeriesId));
}

/** Each published live series with the tests of its published live tests, for access checks. */
export async function liveSeriesTests() {
  const [lives, series] = await Promise.all([publishedLiveTests(), publishedLiveSeries()]);
  return series.map((s) => ({ series: s, testIds: [...new Set(lives.filter((l) => l.liveSeriesId === s.id).map((l) => l.testId))] }));
}

/**
 * Whether the test is the paper of an ended live test in a published live series: its buyers can
 * retake it as practice even when the test itself was never published.
 */
export async function isEndedLivePaper(testId: string) {
  const [lives, series] = await Promise.all([publishedLiveTests(), publishedLiveSeries()]);
  const shown = new Set(series.map((s) => s.id));
  const test = await cachedMockTest(testId);
  if (!test) return false;
  return lives.some((l) => l.testId === testId && l.liveSeriesId && shown.has(l.liveSeriesId) && liveTimes(l, test.durationMinutes).endsAt <= Date.now());
}
