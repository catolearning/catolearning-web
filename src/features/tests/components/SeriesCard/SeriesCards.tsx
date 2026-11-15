'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMockTestAccess } from '@/features/tests/queries/mockTests';
import { seriesPrice } from '@/features/tests/lib/series';
import type { TestSeries } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatPrice } from '@/shared/lib/format';
import { IconArrowRight, IconCheck } from '@/shared/ui/icons';
// The cards are the mock tests page's own, so the home page's look the same.
import styles from '@/features/tests/views/MockTestsListView/MockTestsListView.module.css';

export type Heading = 'h2' | 'h3';

function SeriesCard({ series, Title }: { series: TestSeries; Title: Heading }) {
  const access = useMockTestAccess();
  const owned = access.ownsSeries(series._id);
  const price = seriesPrice(series);
  return (
    <li className={styles.card}>
      {series.thumbnail ? (
        <div className={styles.thumbWrap}>
          <Image src={series.thumbnail} alt="" width={1280} height={720} sizes="(min-width: 1024px) 400px, 100vw" className={styles.thumb} />
          <span className={cx(styles.free, styles.freeRight)}>{owned ? 'Yours' : 'Test series'}</span>
        </div>
      ) : (
        <div className={cx(styles.cover, styles.seriesCover)} aria-hidden="true">
          <span className={styles.palette} />
          <span className={cx(styles.free, styles.freeRight)}>{owned ? 'Yours' : 'Test series'}</span>
          <span className={styles.coverStat}>
            <strong>{series.tests.length}</strong> tests
          </span>
          <span className={styles.coverTime}>{`${series.content.length} sections`}</span>
        </div>
      )}
      <div className={styles.body}>
        <Title className={styles.cardTitle}>
          <Link href={`/mock-tests/series/${series.slug}`} className={styles.cardLink}>
            {series.title}
          </Link>
        </Title>
        <ul className={styles.facts}>
          <li>{series.tests.length} tests</li>
          {series.content.slice(0, 3).map((s) => (
            <li key={s.sectionId}>{s.title}</li>
          ))}
        </ul>
        <div className={styles.footer}>
          {owned ? (
            <span className={styles.statusDone}>
              <IconCheck className={styles.statusIcon} /> You have this series
            </span>
          ) : (
            <p className={styles.price}>
              <strong className={styles.priceNow}>{formatPrice(price)}</strong>
              {price < series.price && (
                <>
                  <s className={styles.priceWas}>
                    <span className="sr-only">Original price </span>
                    {formatPrice(series.price)}
                  </s>
                  <span className={styles.priceOff}>{Math.round((1 - price / series.price) * 100)}% off</span>
                </>
              )}
            </p>
          )}
          <span className={styles.cta} aria-hidden="true">
            {owned ? 'Open series' : 'View series'}
            <IconArrowRight className={styles.ctaArrow} />
          </span>
        </div>
      </div>
    </li>
  );
}

/** Test series as a grid of cards (the mock tests page, and paid series on the home page). */
export default function SeriesCards({ series, Title }: { series: TestSeries[]; Title: Heading }) {
  return (
    <ul className={styles.grid}>
      {series.map((s) => (
        <SeriesCard key={s._id} series={s} Title={Title} />
      ))}
    </ul>
  );
}
