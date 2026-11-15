'use client';

import Link from 'next/link';
import { SeriesCards, useTestSeriesList } from '@/features/tests';
import SectionHeader from '../SectionHeader';
import styles from './PaidTestsSection.module.css';

/** The home page shows this many; the mock tests page has the rest. */
const SHOWN = 3;

// "Practice with mock tests": the test series on sale, under the courses, as the mock tests page shows
// them. Free series are left to "Try a free mock test" below. Hidden when none is on sale.
export default function PaidTestsSection() {
  const series = (useTestSeriesList().data ?? []).filter((s) => s.isPublished && s.price > 0);
  if (!series.length) return null;
  return (
    <section className={styles.section} aria-labelledby="paid-tests-home">
      <SectionHeader title="Practice with mock tests" id="paid-tests-home">
        Test series in the real exam format, with previous year and model papers, a timer, and your score, rank and every answer explained.
      </SectionHeader>
      <div className={styles.body}>
        <SeriesCards series={series.slice(0, SHOWN)} Title="h3" />
      </div>
      <Link href="/mock-tests" className={styles.all}>
        See all test series
      </Link>
    </section>
  );
}
