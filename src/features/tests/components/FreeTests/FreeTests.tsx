import Link from 'next/link';
import { lockedTests, seriesWithTest } from '@/features/tests/lib/series';
import type { LiveTest, MockTestSummary, TestSeries } from '@/features/tests/types';
import { formatDurationShort } from '@/shared/lib/format';
import { IconArrowRight, IconClock } from '@/shared/ui/icons';
import styles from './FreeTests.module.css';

interface FreeTestsProps {
  tests: MockTestSummary[];
  series: TestSeries[];
  /** Published live tests: a live test series' papers are its buyers', so they aren't offered free. */
  lives?: LiveTest[];
  /** At most this many. */
  limit?: number;
  headingLevel?: 'h2' | 'h3';
}

/** Tests anyone signed in can take: free previews in a published series, and tests in no series. */
export function freeTests(tests: MockTestSummary[], series: TestSeries[], lives: LiveTest[] = []) {
  const locked = lockedTests(series, lives);
  return tests.filter((t) => t.isPublished && t.questionCount > 0 && !locked.has(t._id));
}

// "Try a free test": the way in for new students. Each card starts the test, and a test from a
// series also links on to the full series, which is what's for sale.
export default function FreeTests({ tests, series, lives = [], limit = 6, headingLevel = 'h3' }: FreeTestsProps) {
  const free = freeTests(tests, series, lives).slice(0, limit);
  const Title = headingLevel;
  if (!free.length) return null;
  return (
    <ul className={styles.grid}>
      {free.map((test) => {
        const from = seriesWithTest(series, test)[0];
        return (
          <li key={test._id} className={styles.card}>
            {/* A cover drawn in CSS, like the test series cards: a question palette behind the test's length. */}
            <div className={styles.cover} aria-hidden="true">
              <span className={styles.palette} />
              <span className={styles.badge}>Free</span>
              <span className={styles.coverStat}>
                <strong>{test.questionCount}</strong> questions
              </span>
              <span className={styles.coverTime}>
                <IconClock className={styles.coverIcon} /> {formatDurationShort(test.durationMinutes)}
              </span>
            </div>
            <div className={styles.body}>
              <Title className={styles.title}>
                {/* The whole card starts the test through this link's ::after. */}
                <Link href={`/mock-tests/${test.slug}`} className={styles.link}>
                  {test.title}
                </Link>
              </Title>
              <ul className={styles.facts}>
                <li>{test.questionCount} questions</li>
                <li>{test.totalMarks} marks</li>
                <li>{formatDurationShort(test.durationMinutes)}</li>
              </ul>
              {from && <p className={styles.from}>{`A free preview from ${from.title}`}</p>}
              <div className={styles.footer}>
                {from ? (
                  <Link href={`/mock-tests/series/${from.slug}`} className={styles.series}>
                    {`See all ${from.tests.length} tests`}
                  </Link>
                ) : (
                  <span className={styles.note}>Free for signed-in students</span>
                )}
                <span className={styles.cta} aria-hidden="true">
                  Start free test
                  <IconArrowRight className={styles.ctaArrow} />
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
