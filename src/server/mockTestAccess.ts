import 'server-only';
import { ApiError } from '@/api/errors';
import type { TestSeries } from '@/generated/prisma/client';
import type { Caller } from './guard';
import { prisma } from './db';
import { seriesContentOf } from './serializers';
import { publishedSeries, seriesCourseIds } from './testSeries';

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
    courseIds.length ? prisma.enrollment.findMany({ where: { studentId, courseId: { in: courseIds } }, select: { courseId: true } }) : [],
  ]);
  const courses = new Set(enrolled.map((e) => e.courseId));
  const owned = new Set(paid.map((p) => p.testSeriesId!));
  for (const s of series) if (seriesCourseIds(s).some((id) => courses.has(id))) owned.add(s.id);
  return owned;
}

export async function canTakeTest(caller: Caller, testId: string) {
  if (caller.role === 'admin') return true;
  const placements = (await publishedSeries()).flatMap((s) =>
    seriesContentOf(s.content)
      .flatMap((sec) => sec.subsections.flatMap((sub) => sub.items))
      .filter((i) => i.testId === testId)
      .map((i) => ({ series: s, free: i.isPreviewFree }))
  );
  if (!placements.length || placements.some((p) => p.free)) return true;
  return (await ownedSeriesIds(caller.id, [...new Set(placements.map((p) => p.series))])).size > 0;
}

export async function assertCanTakeTest(caller: Caller, testId: string) {
  if (!(await canTakeTest(caller, testId))) throw new ApiError(402, 'This test is part of a test series. Get the series to take it');
}

/** The published series the student owns, and every test in them, for the mock test pages. */
export async function testsOwnedBy(studentId: string) {
  const series = await publishedSeries();
  const owned = await ownedSeriesIds(studentId, series);
  const testIds = new Set(
    series.filter((s) => owned.has(s.id)).flatMap((s) => seriesContentOf(s.content).flatMap((sec) => sec.subsections.flatMap((sub) => sub.items.map((i) => i.testId))))
  );
  return { testIds: [...testIds], seriesIds: [...owned] };
}
