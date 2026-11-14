'use client';

import Link from 'next/link';
import { countdown, liveStateOf, useNow } from '@/features/tests/lib/live';
import { seriesPrice } from '@/features/tests/lib/series';
import { useMockTestAccess } from '@/features/tests/queries/mockTests';
import type { LiveSeries } from '@/features/tests/types';
import { formatPrice } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import { IconArrowRight } from '@/shared/ui/icons';
import { RemindMe } from './LiveTestCard';
import styles from './LiveTestCard.module.css';

const at = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * A live test series (a product of its own) as one card on the mock tests page: its live tests as
 * dots (done, current, upcoming), the one happening now or next with a countdown to its real start,
 * and its price. The card opens its page, which has the schedule, the overall live rank and Buy.
 */
export default function LiveSeriesCard({ series }: { series: LiveSeries }) {
  const now = useNow(1000);
  const access = useMockTestAccess();
  // A free live series (price 0) is everyone's: no price, just the action.
  const free = series.price === 0;
  const owned = free || (access.isSuccess && access.ownsLiveSeries(series._id));
  const ordered = series.lives;
  // The one to show: live now, else the next to start, else the last one (all done).
  const current = ordered.find((l) => liveStateOf(l, now) === 'open' || liveStateOf(l, now) === 'running') ?? ordered.find((l) => liveStateOf(l, now) === 'scheduled') ?? ordered.at(-1)!;
  const state = liveStateOf(current, now);
  const done = ordered.filter((l) => liveStateOf(l, now) === 'ended').length;
  const index = ordered.indexOf(current);
  const live = state === 'open' || state === 'running';

  return (
    <li className={styles.card}>
      <div className={cx(styles.top, state === 'open' && styles.topLive)}>
        <span className={cx(styles.state, live && styles.stateLive)}>
          {live && <span className={styles.dot} aria-hidden="true" />}
          {live ? 'Live now' : state === 'scheduled' ? (free ? 'Free live test series' : 'Live test series') : 'Series complete'}
        </span>
        <p className={styles.when}>{state === 'ended' ? ordered.length === 1 ? 'Its live test is done' : `All ${ordered.length} live tests done` : `Live test ${index + 1} of ${ordered.length} · ${at(current.startsAt)}`}</p>
        <p className={styles.count}>
          {state === 'scheduled'
            ? `Next in ${countdown(current.startsAt, now)}`
            : state === 'open'
              ? `Entry closes in ${countdown(current.entryClosesAt, now)}`
              : state === 'running'
                ? `Ends in ${countdown(current.endsAt, now)}`
                : 'Overall rank is out'}
        </p>
      </div>
      <div className={styles.body}>
        <p className={styles.series}>{`Live test series · ${ordered.length} live ${ordered.length === 1 ? 'test' : 'tests'}`}</p>
        <h3 className={styles.title}>
          <Link href={`/mock-tests/live-series/${series.slug}`} className={styles.link}>
            {series.title}
          </Link>
        </h3>
        {/* One dot per live test: filled when done, ringed for the current one. */}
        <ol className={styles.dots} aria-label={`${done} of ${ordered.length} live tests done`}>
          {ordered.map((l, i) => (
            <li key={l._id} className={cx(styles.step, i < done && styles.stepDone, l._id === current._id && state !== 'ended' && styles.stepNow)} title={`${l.title} · ${at(l.startsAt)}`} />
          ))}
        </ol>
        <p className={styles.meta}>{state === 'ended' ? 'Every live test is over.' : current.title}</p>
        <div className={styles.footer}>
          {/* Buyers (and anyone, for a free live test) act on the current one; others see the price. */}
          {!owned && !(current.isFree && state !== 'ended') ? (
            <p className={styles.price}>{formatPrice(seriesPrice(series))}</p>
          ) : state === 'scheduled' ? (
            <RemindMe live={current} />
          ) : state === 'open' ? (
            <Link href={`/test/instructions/${current.test._id}?live=${current._id}`} className={styles.join}>
              Join now
              <IconArrowRight className={styles.arrow} />
            </Link>
          ) : (
            <span />
          )}
          <span className={styles.more} aria-hidden="true">
            {free ? 'Free · view schedule' : owned ? 'View schedule' : 'View live series'}
          </span>
        </div>
      </div>
    </li>
  );
}
