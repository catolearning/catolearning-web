'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/features/auth';
import { LIVE_STATE_LABEL, liveStateOf, useNow } from '@/features/tests/lib/live';
import { useSeriesLiveRank } from '@/features/tests/queries/mockTests';
import type { AttemptSummary, LiveTest } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import QueryState from '@/shared/ui/QueryState';
import styles from './SeriesLive.module.css';

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// The overall live rank: everyone's live scores across the series' ended live tests, added up.
function OverallRank({ seriesId }: { seriesId: string }) {
  const query = useSeriesLiveRank(seriesId);
  return (
    <section className={styles.section} aria-labelledby="series-rank-heading">
      <h2 id="series-rank-heading" className={styles.heading}>
        Overall live rank
      </h2>
      <QueryState queries={[query]} spinnerSize="sm">
        {(board) =>
          board.top.length ? (
            <>
              <p className={styles.note}>
                {`Live scores added up across ${board.endedCount} live ${board.endedCount === 1 ? 'test' : 'tests'} (out of ${board.totalMarks}). ${board.rankedCount} ${board.rankedCount === 1 ? 'student' : 'students'} ranked.`}
                {board.me && ` You're #${board.me.rank}.`}
              </p>
              <ol className={styles.list}>
                {[...board.top, ...(board.me && !board.top.some((e) => e.student._id === board.me!.student._id) ? [board.me] : [])].map((e) => (
                  <li key={e.student._id} className={cx(styles.row, e.student._id === board.me?.student._id && styles.me)}>
                    <span className={cx(styles.rank, e.rank <= 3 && styles.podium)}>#{e.rank}</span>
                    <Image src={e.student.imageUrl} alt="" width={32} height={32} className={styles.avatar} />
                    <span className={styles.name}>{e.student.name}</span>
                    <span className={styles.result}>
                      <strong>{e.score}</strong>
                      <span className={styles.small}>{`${e.testsTaken} ${e.testsTaken === 1 ? 'test' : 'tests'}`}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className={styles.note}>The overall rank adds up everyone&apos;s live scores. It starts once the first live test ends.</p>
          )
        }
      </QueryState>
    </section>
  );
}

// A live test series' schedule: each live test in order, where it stands, and the student's own
// score in it; then the overall live rank across them.
export default function SeriesLive({ seriesId, lives, attempts }: { seriesId: string; lives: LiveTest[]; attempts: AttemptSummary[] }) {
  const { user } = useAuth();
  const now = useNow(30_000);
  if (!lives.length) return null;
  const ordered = [...lives].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const anyEnded = ordered.some((l) => liveStateOf(l, now) === 'ended');
  return (
    <>
      <section className={styles.section} aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className={styles.heading}>
          Live test schedule
        </h2>
        <p className={styles.note}>Each one is held live, like the real exam: everyone starts and finishes together.</p>
        <ol className={styles.schedule}>
          {ordered.map((live, i) => {
            const state = liveStateOf(live, now);
            const mine = attempts.find((a) => a.liveTestId === live._id && a.submittedAt);
            return (
              <li key={live._id} className={styles.item}>
                <span className={styles.number}>{i + 1}</span>
                <span className={styles.text}>
                  <Link href={`/mock-tests/live/${live._id}`} className={styles.title}>
                    {live.title}
                  </Link>
                  <span className={styles.when}>{`${when(live.startsAt)}${live.isFree ? ' · Free for everyone' : ''}`}</span>
                </span>
                <span className={styles.end}>
                  {mine ? (
                    <span className={styles.score}>{`${mine.score ?? 0}/${mine.totalMarks}`}</span>
                  ) : (
                    <span className={cx(styles.state, (state === 'open' || state === 'running') && styles.stateLive)}>{LIVE_STATE_LABEL[state]}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      {anyEnded && user && <OverallRank seriesId={seriesId} />}
    </>
  );
}
