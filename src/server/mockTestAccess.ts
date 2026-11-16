import 'server-only';
import { isContentAdmin, TEST_PAGES } from './permissions';
import { ApiError } from '@/api/errors';
import type { LiveSeries, TestSeries } from '@/generated/prisma/client';
import type { Caller } from './guard';
import { prisma } from './db';
import { seriesContentOf } from './serializers';
import { liveSeriesTests } from './liveTests';
import { publishedSeries, seriesCourseIds } from './testSeries';
import { activeEnrollment } from './validity';

// Who may start a mock test. Nothing is stored for it: access is worked out from published
// series, payments and enrollments, so refunds and course changes apply at once.
// A test in no published series is free. A test in one is locked to that series' owners,
// unless it's a free preview in one of the series it's in. Owning a series means a paid
// payment for it, or an enrollment in a course that includes it (bundles enroll too).
// Only starting is checked (POST /api/me/attempts); the exam path stays query-free.

/** Which of these series the student owns. */
export async function ownedSeriesIds(studentId: string, series: Pick<TestSeries, 'id' | 'courseIds'>[]) {
  if (!series.length) return new Set<string>();
  const courseIds = [...new Set(series.flatMap(seriesCourseIds))];
  const [paid, enrolled] = await Promise.all([
    prisma.payment.findMany({ where: { studentId, status: 'paid', testSeriesId: { in: series.map((s) => s.id) } }, select: { testSeriesId: true } }),
    courseIds.length ? prisma.enrollment.findMany({ where: { studentId, courseId: { in: courseIds }, ...activeEnrollment() }, select: { courseId: true } }) : [],
  ]);
  const courses = new Set(enrolled.map((e) => e.courseId));
  const owned = new Set(paid.map((p) => p.testSeriesId!));
  for (const s of series) if (seriesCourseIds(s).some((id) => courses.has(id))) owned.add(s.id);
  return owned;
}

/**
 * Which of these live test series the student has: a free one (price 0, for everyone signed in),
 * a paid payment for it, or one of its courses.
 */
export async function ownedLiveSeriesIds(studentId: string, series: Pick<LiveSeries, 'id' | 'courseIds' | 'price'>[]) {
  const free = series.filter((s) => s.price === 0).map((s) => s.id);
  series = series.filter((s) => s.price > 0);
  if (!series.length) return new Set(free);
  const courseIds = [...new Set(series.flatMap(seriesCourseIds))];
  const [paid, enrolled] = await Promise.all([
    prisma.payment.findMany({ where: { studentId, status: 'paid', liveSeriesId: { in: series.map((s) => s.id) } }, select: { liveSeriesId: true } }),
    courseIds.length ? prisma.enrollment.findMany({ where: { studentId, courseId: { in: courseIds }, ...activeEnrollment() }, select: { courseId: true } }) : [],
  ]);
  const courses = new Set(enrolled.map((e) => e.courseId));
  const owned = new Set([...free, ...paid.map((p) => p.liveSeriesId!)]);
  for (const s of series) if (seriesCourseIds(s).some((id) => courses.has(id))) owned.add(s.id);
  return owned;
}

// A paper held live in a published live test series is kept for that live series' buyers, who can
// retake it as practice once it has ended (a test series it's also in, or a free preview there, opens it too).
export async function canTakeTest(caller: Caller, testId: string) {
  if (isContentAdmin(caller, TEST_PAGES)) return true;
  const placements = (await publishedSeries()).flatMap((s) =>
    seriesContentOf(s.content)
      .flatMap((sec) => sec.subsections.flatMap((sub) => sub.items))
      .filter((i) => i.testId === testId)
      .map((i) => ({ series: s, free: i.isPreviewFree }))
  );
  const live = (await liveSeriesTests()).filter((l) => l.testIds.includes(testId)).map((l) => l.series);
  // Papers of a free live series (price 0) are free once their live test is over, like the series.
  if ((!placements.length && !live.length) || placements.some((p) => p.free) || (!placements.length && live.some((s) => s.price === 0))) return true;
  if (placements.length && (await ownedSeriesIds(caller.id, [...new Set(placements.map((p) => p.series))])).size) return true;
  return live.length > 0 && (await ownedLiveSeriesIds(caller.id, live)).size > 0;
}

export async function assertCanTakeTest(caller: Caller, testId: string) {
  if (!(await canTakeTest(caller, testId))) throw new ApiError(402, 'This test is part of a series. Get the series to take it');
}

/** The published series the student owns, and every test in them, for the mock test pages. */
export async function testsOwnedBy(studentId: string) {
  const [series, live] = await Promise.all([publishedSeries(), liveSeriesTests()]);
  const [owned, liveOwned] = await Promise.all([ownedSeriesIds(studentId, series), ownedLiveSeriesIds(studentId, live.map((l) => l.series))]);
  const testIds = new Set([
    ...series.filter((s) => owned.has(s.id)).flatMap((s) => seriesContentOf(s.content).flatMap((sec) => sec.subsections.flatMap((sub) => sub.items.map((i) => i.testId)))),
    ...live.filter((l) => liveOwned.has(l.series.id)).flatMap((l) => l.testIds),
  ]);
  return { testIds: [...testIds], seriesIds: [...owned], liveSeriesIds: [...liveOwned] };
}
