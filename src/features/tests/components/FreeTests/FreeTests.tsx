import Link from 'next/link';
import { lockedTests, seriesWithTest } from '@/features/tests/lib/series';
import type { LiveTest, MockTestSummary, TestSeries } from '@/features/tests/types';
import { formatDurationShort } from '@/shared/lib/format';
import { IconChart, IconClock, IconFile } from '@/shared/ui/icons';
import ProductCard, { ProductCover } from '@/shared/ui/ProductCard';
import styles from './FreeTests.module.css';
import type { CarouselTrack } from '@/shared/ui/Carousel';

interface FreeTestsProps {
  tests: MockTestSummary[];
  series: TestSeries[];
  /** Published live tests: a live test series' papers are its buyers', so they aren't offered free. */
  lives?: LiveTest[];
  /** At most this many. */
  limit?: number;
  headingLevel?: 'h2' | 'h3';
  /** Render as a carousel's row (the home page) instead of a grid. */
  track?: CarouselTrack;
}

/** Tests anyone signed in can take: free previews in a published series, and tests in no series. */
export function freeTests(tests: MockTestSummary[], series: TestSeries[], lives: LiveTest[] = []) {
  const locked = lockedTests(series, lives);
  return tests.filter((t) => t.isPublished && t.questionCount > 0 && !locked.has(t._id));
}

// "Try a free test": the way in for new students. Each card starts the test, and a test from a
// series also links on to the full series, which is what's for sale.
export default function FreeTests({ tests, series, lives = [], limit = 6, headingLevel = 'h3', track }: FreeTestsProps) {
  const free = freeTests(tests, series, lives).slice(0, limit);
  const Title = headingLevel;
  if (!free.length) return null;
  return (
    <ul ref={track?.ref} className={track?.className ?? styles.grid} data-card-rows={track ? undefined : ''}>
      {free.map((test) => {
        const from = seriesWithTest(series, test)[0];
        return (
          <li key={test._id}>
            <ProductCard
              href={`/mock-tests/${test.slug}`}
              title={test.title}
              headingLevel={Title === 'h2' ? 2 : 3}
              kind="Free mock test"
              eyebrow={test.exam || undefined}
              cover={<ProductCover stat={test.questionCount} unit="questions" line={<><IconClock /> {formatDurationShort(test.durationMinutes)}</>} />}
              tag={{ label: 'Free', tone: 'free' }}
              byline={from ? { text: `A free preview from ${from.title}` } : undefined}
              // The cover already shows the questions and time.
              facts={[
                { icon: <IconChart />, label: `${test.totalMarks} marks` },
                ...(test.sections.length > 1 ? [{ icon: <IconFile />, label: `${test.sections.length} sections` }] : []),
              ]}
              extra={
                from && (
                  // Above the card-wide link, so it opens the series rather than the test.
                  <Link href={`/mock-tests/series/${from.slug}`} className={styles.series}>
                    {`See all ${from.tests.length} tests in the series`}
                  </Link>
                )
              }
              status={{ text: 'Free', tone: 'success' }}
              cta="Start free test"
            />
          </li>
        );
      })}
    </ul>
  );
}
