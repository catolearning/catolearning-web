'use client';

import Link from 'next/link';
import { useAuth, useSignInModal } from '@/features/auth';
import { LIVE_STATE_LABEL, countdown, liveStateOf, useNow } from '@/features/tests/lib/live';
import { useMyLiveRegistrations, useRegisterForLiveTest } from '@/features/tests/queries/mockTests';
import type { LiveTest } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatDurationShort } from '@/shared/lib/format';
import { IconArrowRight, IconClock } from '@/shared/ui/icons';
import { useToast } from '@/shared/ui/Toast';
import styles from './LiveTestCard.module.css';

const at = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** "Remind me" for a live test that hasn't started; signed out, it asks to sign in first. */
export function RemindMe({ live, className }: { live: LiveTest; className?: string }) {
  const { user } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const toast = useToast();
  const mine = useMyLiveRegistrations();
  const register = useRegisterForLiveTest();
  const on = mine.isRegistered(live._id);
  const toggle = () => {
    if (!user) return openSignIn();
    register.mutate(
      { id: live._id, on: !on },
      {
        onSuccess: () => toast.success(on ? 'Reminder removed' : "You're on the list. We'll remind you before it starts."),
        onError: (e) => toast.error(e.message),
      }
    );
  };
  return (
    <button type="button" className={cx(styles.remind, on && styles.remindOn, className)} onClick={toggle} disabled={register.isPending} aria-pressed={on}>
      {on ? '✓ Reminder set' : 'Remind me'}
    </button>
  );
}

// A live mock test on the mock tests page: when it is, a real countdown to its start, and the one
// thing to do now (set a reminder, join while entry is open, or see the results).
export default function LiveTestCard({ live }: { live: LiveTest }) {
  const now = useNow(1000);
  const state = liveStateOf(live, now);
  const page = `/mock-tests/live/${live._id}`;
  return (
    <li className={styles.card}>
      <div className={cx(styles.top, state === 'open' && styles.topLive)}>
        <span className={cx(styles.state, (state === 'open' || state === 'running') && styles.stateLive)}>
          {(state === 'open' || state === 'running') && <span className={styles.dot} aria-hidden="true" />}
          {LIVE_STATE_LABEL[state]}
        </span>
        <p className={styles.when}>{at(live.startsAt)}</p>
        <p className={styles.count} aria-live="off">
          {state === 'scheduled'
            ? `Starts in ${countdown(live.startsAt, now)}`
            : state === 'open'
              ? `Entry closes in ${countdown(live.entryClosesAt, now)}`
              : state === 'running'
                ? `Ends in ${countdown(live.endsAt, now)}`
                : 'The rank list is out'}
        </p>
      </div>
      <div className={styles.body}>
        {live.series && <p className={styles.series}>{`${live.number ? `Live test ${live.number.index} of ${live.number.total} · ` : ''}${live.series.title}`}</p>}
        <h3 className={styles.title}>
          <Link href={page} className={styles.link}>
            {live.title}
          </Link>
        </h3>
        <p className={styles.meta}>
          {`${live.test.questionCount} questions · ${live.test.totalMarks} marks · `}
          <IconClock className={styles.icon} />
          {formatDurationShort(live.test.durationMinutes)}
          {!live.isFree && !live.series?.isFree && (live.series ? ' · For live series buyers' : ' · For series students')}
        </p>
        <div className={styles.footer}>
          {state === 'scheduled' ? (
            <RemindMe live={live} />
          ) : state === 'open' ? (
            <Link href={`/test/instructions/${live.test._id}?live=${live._id}`} className={styles.join}>
              Join now
              <IconArrowRight className={styles.arrow} />
            </Link>
          ) : (
            <span />
          )}
          <span className={styles.more} aria-hidden="true">
            {state === 'ended' ? 'See results' : 'Details'}
          </span>
        </div>
      </div>
    </li>
  );
}
