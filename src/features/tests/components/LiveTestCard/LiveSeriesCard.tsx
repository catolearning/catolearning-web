'use client';

import Link from 'next/link';
import { countdown, liveStateOf, useNow } from '@/features/tests/lib/live';
import { seriesPrice } from '@/features/tests/lib/series';
import { useMockTestAccess } from '@/features/tests/queries/mockTests';
import type { LiveSeries } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { IconArrowRight, IconCheck, IconTests } from '@/shared/ui/icons';
import ProductCard from '@/shared/ui/ProductCard';
import { LiveCover, RemindMe, at } from './LiveTestCard';
import styles from './LiveTestCard.module.css';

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

  return (
    <li>
      <ProductCard
        href={`/mock-tests/live-series/${series.slug}`}
        title={series.title}
        kind="Live test series"
        eyebrow={series.exam || undefined}
        cover={
          <LiveCover
            state={state}
            when={state === 'ended' ? (ordered.length === 1 ? 'Its live test is done' : `All ${ordered.length} live tests done`) : `Live test ${index + 1} of ${ordered.length} · ${at(current.startsAt)}`}
            count={
              state === 'scheduled'
                ? `Next in ${countdown(current.startsAt, now)}`
                : state === 'open'
                  ? `Entry closes in ${countdown(current.entryClosesAt, now)}`
                  : state === 'running'
                    ? `Ends in ${countdown(current.endsAt, now)}`
                    : 'Overall rank is out'
            }
          />
        }
        tag={owned && !free ? { label: 'Yours', tone: 'owned' } : free ? { label: 'Free', tone: 'free' } : undefined}
        byline={{ text: state === 'ended' ? 'Every live test is over' : `Next: ${current.title}` }}
        facts={[
          { icon: <IconTests />, label: `${ordered.length} live test${ordered.length === 1 ? '' : 's'}` },
          { icon: <IconCheck />, label: `${done} done` },
        ]}
        extra={
          // One dot per live test: filled when done, ringed for the current one.
          <ol className={styles.dots} aria-label={`${done} of ${ordered.length} live tests done`}>
            {ordered.map((l, i) => (
              <li key={l._id} className={cx(styles.step, i < done && styles.stepDone, l._id === current._id && state !== 'ended' && styles.stepNow)} title={`${l.title} · ${at(l.startsAt)}`} />
            ))}
          </ol>
        }
        price={!owned && !(current.isFree && state !== 'ended') ? { now: seriesPrice(series), was: series.discount > 0 ? series.price : undefined } : undefined}
        status={free ? { text: 'Free for everyone signed in', tone: 'success' } : owned ? { text: 'You have this series', tone: 'success' } : !owned && current.isFree && state !== 'ended' ? { text: 'This one is free to join', tone: 'success' } : undefined}
        cta={owned ? 'View schedule' : 'View live series'}
        action={
          // Buyers (and anyone, for a free live test) act on the current one.
          owned || (current.isFree && state !== 'ended') ? (
            state === 'scheduled' ? (
              <RemindMe live={current} />
            ) : state === 'open' ? (
              <Link href={`/test/instructions/${current.test._id}?live=${current._id}`} className={styles.join}>
                Join now
                <IconArrowRight className={styles.arrow} />
              </Link>
            ) : undefined
          ) : undefined
        }
      />
    </li>
  );
}
