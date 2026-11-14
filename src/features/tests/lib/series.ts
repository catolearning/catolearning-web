import type { MockTestSummary, SeriesItem, SeriesSection, TestSeries, LiveTest } from '@/features/tests/types';

// Reading a series' sections → sub-sections → tests. Used by the API (server) and the pages.

/**
 * A series thumbnail: 16:9, shown whole on its card and page like a course's. Ready-made designs
 * keep their text in the middle 14:5 band (`band` pixels tall), so it also reads well cropped.
 */
export const SERIES_THUMBNAIL = { width: 1280, height: 720, band: 457 } as const;

export const seriesItems = (content: Pick<SeriesSection, 'subsections'>[]): SeriesItem[] => content.flatMap((s) => s.subsections.flatMap((sub) => sub.items));

/** What a series costs after its own discount, rounded to the rupee. */
export const seriesPrice = (series: { price: number; discount: number }) => Math.max(0, Math.round(series.price - ((series.discount || 0) * series.price) / 100));

/**
 * The tests that published series lock to their buyers: every test a series lists, unless it's a
 * free preview in one of them. Tests in no published series are free for anyone signed in.
 */
export function lockedTests(series: Pick<TestSeries, 'isPublished' | 'content'>[], lives: Pick<LiveTest, 'series' | 'test'>[] = []) {
  const listed = new Set<string>();
  const free = new Set<string>();
  for (const s of series) {
    if (!s.isPublished) continue;
    for (const item of seriesItems(s.content)) (item.isPreviewFree ? free : listed).add(item.testId);
  }
  // A live test series' papers (the public list only has published live series' live tests).
  for (const live of lives) if (live.series && !live.series.isFree) listed.add(live.test._id);
  return new Set([...listed].filter((id) => !free.has(id)));
}

/** The published series a test is in, for "Part of …" links. */
export const seriesWithTest = <T extends Pick<TestSeries, 'isPublished' | 'content'>>(series: T[], test: Pick<MockTestSummary, '_id'>) =>
  series.filter((s) => s.isPublished && seriesItems(s.content).some((i) => i.testId === test._id));
