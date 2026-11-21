'use client';

import { useMockTestAccess } from '@/features/tests/queries/mockTests';
import { seriesItems, seriesPrice } from '@/features/tests/lib/series';
import type { TestSeries } from '@/features/tests/types';
import { IconCourses, IconFile, IconTests } from '@/shared/ui/icons';
import ProductCard, { ProductCover, type ProductFact } from '@/shared/ui/ProductCard';
// The grid is the mock tests page's own, so the home page's lines up the same.
import styles from '@/features/tests/views/MockTestsListView/MockTestsListView.module.css';
import type { CarouselTrack } from '@/shared/ui/Carousel';

export type Heading = 'h2' | 'h3';

// A test series in the shared ProductCard (on phones a drawn cover like the free tests', its thumbnail
// from 640px): the exam, what's inside (tests, questions, sections, by
// name in the byline), whether a test can be tried free, and the price or "You have this series".
function SeriesCard({ series, Title }: { series: TestSeries; Title: Heading }) {
  const access = useMockTestAccess();
  const owned = access.ownsSeries(series._id);
  const price = seriesPrice(series);
  const tests = series.tests.length;
  const questions = series.tests.reduce((total, t) => total + t.questionCount, 0);
  const freeTries = seriesItems(series.content).filter((i) => i.isPreviewFree).length;

  const facts: ProductFact[] = [{ icon: <IconTests />, label: `${tests} test${tests === 1 ? '' : 's'}` }];
  if (questions) facts.push({ icon: <IconFile />, label: `${questions.toLocaleString('en-IN')} questions` });
  if (series.content.length > 1) facts.push({ icon: <IconCourses />, label: `${series.content.length} sections` });

  return (
    <li>
      <ProductCard
        href={`/mock-tests/series/${series.slug}`}
        title={series.title}
        headingLevel={Title === 'h2' ? 2 : 3}
        kind="Test series"
        eyebrow={series.exam || undefined}
        image={series.thumbnail ? { src: series.thumbnail } : undefined}
        cover={<ProductCover stat={tests} unit={tests === 1 ? 'test' : 'tests'} line={`${series.content.length} section${series.content.length === 1 ? '' : 's'}`} />}
        tag={owned ? { label: 'Yours', tone: 'owned' } : freeTries ? { label: `${freeTries} free to try`, tone: 'free' } : undefined}
        byline={series.content.length ? { text: series.content.map((s) => s.title).join(' · ') } : undefined}
        facts={facts}
        price={owned || price === 0 ? undefined : { now: price, was: price < series.price ? series.price : undefined }}
        status={owned ? { text: 'You have this series', tone: 'success' } : price === 0 ? { text: 'Free', tone: 'success' } : undefined}
        cta={owned ? 'Open series' : 'View series'}
      />
    </li>
  );
}

/** Test series as a grid of cards (the mock tests page), or a carousel's row (`track`, the home page). */
export default function SeriesCards({ series, Title, track }: { series: TestSeries[]; Title: Heading; track?: CarouselTrack }) {
  return (
    <ul ref={track?.ref} className={track?.className ?? styles.grid} data-card-rows={track ? undefined : ''}>
      {series.map((s) => (
        <SeriesCard key={s._id} series={s} Title={Title} />
      ))}
    </ul>
  );
}
