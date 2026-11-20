'use client';

import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { useAuth, useSignInModal } from '@/features/auth';
import Leaderboard from '@/features/tests/components/Leaderboard';
import { RemindMe } from '@/features/tests/components/LiveTestCard/LiveTestCard';
import { LIVE_STATE_LABEL, countdown, liveStateOf, useNow } from '@/features/tests/lib/live';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useLiveTest, useMockTestAccess } from '@/features/tests/queries/mockTests';
import type { LiveTest } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatDurationShort } from '@/shared/lib/format';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import styles from './LiveTestView.module.css';

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function Live({ live }: { live: LiveTest }) {
  const router = useRouter();
  const { user } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const now = useNow(1000);
  const state = liveStateOf(live, now);
  const mine = (useMyAttempts().data ?? []).find((a) => a.liveTestId === live._id);
  const access = useMockTestAccess();
  const join = () => {
    const instructions = `/test/instructions/${live.test._id}?live=${live._id}`;
    return user ? router.push(instructions) : openSignIn({ reason: 'join this live test', next: instructions });
  };
  // A live series' live test that isn't free: for its buyers. Once over, they can retake the paper.
  const forBuyers = !live.isFree && live.series && !live.series.isFree;
  const owns = Boolean(live.series && access.isSuccess && access.ownsLiveSeries(live.series._id));
  const getSeries = forBuyers && !owns && access.isSuccess && state !== 'ended' && (
    <Button href={`/mock-tests/live-series/${live.series!.slug}`}>{`Get ${live.series!.title}`}</Button>
  );

  return (
    <div className={styles.page}>
      <Link href="/mock-tests" className={styles.back}>
        ← All mock tests
      </Link>

      <section className={cx(styles.hero, (state === 'open' || state === 'running') && styles.heroLive)}>
        <span className={styles.state}>{LIVE_STATE_LABEL[state]}</span>
        {live.series && (
          <p className={styles.seriesLine}>
            {live.number && `Live test ${live.number.index} of ${live.number.total} · `}
            <Link href={`/mock-tests/live-series/${live.series.slug}`} className={styles.seriesLink}>
              {live.series.title}
            </Link>
          </p>
        )}
        <h1 className={styles.title}>{live.title}</h1>
        <p className={styles.when}>{`${day(live.startsAt)}, ${time(live.startsAt)} – ${time(live.endsAt)}`}</p>
        <p className={styles.count}>
          {state === 'scheduled'
            ? `Starts in ${countdown(live.startsAt, now)}`
            : state === 'open'
              ? `Live now · entry closes in ${countdown(live.entryClosesAt, now)}`
              : state === 'running'
                ? `Entry closed · ends in ${countdown(live.endsAt, now)}`
                : 'Finished · results are out'}
        </p>
        <div className={styles.actions}>
          {mine && !mine.submittedAt && state !== 'ended' ? (
            <Button href={`/test/${mine._id}`}>Back to your test</Button>
          ) : mine?.submittedAt ? (
            <Button href={`/test-results/${mine._id}`}>See your score and answers</Button>
          ) : getSeries ? (
            getSeries
          ) : state === 'scheduled' ? (
            <RemindMe live={live} className={styles.remind} />
          ) : state === 'open' ? (
            <Button onClick={join}>{user ? 'Join now' : 'Sign in to join'}</Button>
          ) : null}
          {state === 'ended' && (owns || (user && live.series?.isFree)) && (
            <Button variant="secondary" href={`/test/instructions/${live.test._id}?live=${live._id}`}>
              Retake as practice
            </Button>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>How it works</h2>
        <ul className={styles.rules}>
          <li>{`Everyone starts at ${time(live.startsAt)} and finishes at ${time(live.endsAt)} (${formatDurationShort(live.test.durationMinutes)}).`}</li>
          <li>{`Entry closes at ${time(live.entryClosesAt)}, ${live.entryMinutes} minutes after the start. Join late and you lose the minutes you missed, as in the real exam.`}</li>
          <li>Your score and every answer explained show as soon as you submit. Your rank and the live rank list open for everyone when it ends.</li>
          <li>
            {live.isFree || live.series?.isFree ? (
              'Free for every signed-in student.'
            ) : live.series ? (
              <>
                {'For buyers of the live test series '}
                <Link href={`/mock-tests/live-series/${live.series.slug}`} className={styles.inlineLink}>
                  {live.series.title}
                </Link>
                .
              </>
            ) : (
              'For students who have the test series this test is in.'
            )}
          </li>
          <li>One attempt each. The test runs in the real exam screen: timer, sections and question palette.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>The paper</h2>
        <ul className={styles.facts}>
          <li>{`${live.test.questionCount} questions`}</li>
          <li>{`${live.test.totalMarks} marks`}</li>
          <li>{formatDurationShort(live.test.durationMinutes)}</li>
          {live.test.sections.map((s) => (
            <li key={s.id}>{`${s.title}: ${s.questionCount} × ${s.marksPerQuestion}${s.negativeMarks ? `, −${s.negativeMarks}` : ''}`}</li>
          ))}
        </ul>
      </section>

      {state === 'ended' && user && <Leaderboard testId={live.test._id} liveTestId={live._id} />}
    </div>
  );
}

// A live mock test's page: when it is, a countdown to its real start time, how it works, and the
// one action that fits the moment; after it ends, the student's result and the live rank list.
export default function LiveTestView({ id }: { id: string }) {
  const query = useLiveTest(id);
  return <QueryState queries={[query]}>{(live) => (live ? <Live live={live} /> : notFound())}</QueryState>;
}
