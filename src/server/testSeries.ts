import 'server-only';
import { isContentAdmin, TEST_PAGES } from './permissions';
import { ApiError } from '@/api/errors';
import { seriesItems } from '@/features/tests/lib/series';
import { idList, prisma } from './db';
import type { Caller } from './guard';
import { cachedPublic } from './publicCache';
import { mockTestInclude, seriesContentOf, toMockTestSummary, toTestSeries } from './serializers';
import { LIST_ORDER } from './listOrder';

/** Published series rows, cached like the course list (any admin write clears it). Also used for access. */
export const publishedSeries = () => cachedPublic('testSeries', () => prisma.testSeries.findMany({ where: { isPublished: true }, orderBy: LIST_ORDER }));

// Test series as the API returns them, with their tests filled in. The public sees published
// series and only their published tests. `onlyId` returns just that series.
export async function listTestSeries(caller: Caller | null, onlyId?: string) {
  const admin = isContentAdmin(caller, TEST_PAGES);
  let rows = admin ? await prisma.testSeries.findMany({ orderBy: LIST_ORDER }) : await publishedSeries();
  if (onlyId) rows = rows.filter((s) => s.id === onlyId);
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap((s) => seriesItems(seriesContentOf(s.content)).map((i) => i.testId)))].sort();
  const loadTests = () => prisma.mockTest.findMany({ where: { id: { in: ids } }, include: mockTestInclude });
  const tests = admin ? await loadTests() : await cachedPublic(`seriesTests:${ids.join(',')}`, loadTests);
  const shown = new Map(tests.filter((t) => admin || t.isPublished).map((t) => [t.id, toMockTestSummary(t, admin)]));
  return rows.map((s) => toTestSeries(s, shown, admin));
}

/** The ids of courses that still exist, once each: a deleted course just drops out of the series. */
export const existingCourseIds = async (ids: string[]) =>
  (await prisma.course.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true } })).map((c) => c.id).filter((id, i, all) => all.indexOf(id) === i);

// Its URL must be free, its tests must exist, and a published series needs a
// published test in it.
export async function checkTestSeries(series: { slug: string; content: unknown; isPublished: boolean }, id: string | null) {
  const clash = await prisma.testSeries.findUnique({ where: { slug: series.slug }, select: { id: true } });
  if (clash && clash.id !== id) throw new ApiError(409, `Another test series already uses the URL ${series.slug}`);
  const content = seriesContentOf(series.content as never);
  for (const section of content) {
    for (const sub of section.subsections) {
      if (new Set(sub.items.map((i) => i.testId)).size !== sub.items.length) throw new ApiError(400, `A test is in “${sub.title}” twice`);
    }
  }
  const testIds = [...new Set(seriesItems(content).map((i) => i.testId))];
  const tests = await prisma.mockTest.findMany({ where: { id: { in: testIds } }, select: { id: true, isPublished: true } });
  if (tests.length !== testIds.length) throw new ApiError(400, 'A test in the series no longer exists');
  if (series.isPublished && !tests.some((t) => t.isPublished)) throw new ApiError(400, 'Add a published test before publishing the series');
}

export const seriesTestIds = (row: { content: unknown }) => seriesItems(seriesContentOf(row.content as never)).map((i) => i.testId);
export const seriesCourseIds = (row: { courseIds: unknown }) => idList(row.courseIds as never);
