'use client';

import Link from 'next/link';
import { FreeTests, freeTests, useLiveTests, useMockTests, useTestSeriesList } from '@/features/tests';
import Carousel from '@/shared/ui/Carousel';
import SectionHeader from '../SectionHeader';
import styles from './FreeTestsSection.module.css';

/** The home page's row shows this many; the mock tests page has the rest. */
const SHOWN = 12;

// "Try a free mock test": the first step for a new visitor, before any purchase. Each test links
// on to its full test series. Hidden when there's no free test to offer.
export default function FreeTestsSection() {
  const testsQuery = useMockTests();
  const seriesQuery = useTestSeriesList();
  const tests = testsQuery.data ?? [];
  const series = seriesQuery.data ?? [];
  const lives = useLiveTests().data ?? [];
  if (!freeTests(tests, series, lives).length) return null;
  return (
    <section className={styles.section} aria-labelledby="free-tests-home">
      <SectionHeader title="Try a free mock test" id="free-tests-home">
        Full tests in the real exam format, with your score, rank and every answer explained. Free for every signed-in student.
      </SectionHeader>
      <div className={styles.body}>
        <Carousel label="Free mock tests">{(track) => <FreeTests tests={tests} series={series} lives={lives} limit={SHOWN} track={track} />}</Carousel>
      </div>
      <Link href="/mock-tests" className={styles.all}>
        See all mock tests and test series
      </Link>
    </section>
  );
}
