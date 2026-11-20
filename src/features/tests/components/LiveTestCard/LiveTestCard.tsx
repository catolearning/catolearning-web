'use client';

import Link from 'next/link';
import { useAuth, useSignInModal } from '@/features/auth';
import { LIVE_STATE_LABEL, countdown, liveStateOf, useNow, type LiveState } from '@/features/tests/lib/live';
import { useMyLiveRegistrations, useRegisterForLiveTest } from '@/features/tests/queries/mockTests';
import type { LiveTest } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatDurationShort } from '@/shared/lib/format';
import { IconArrowRight, IconChart, IconClock, IconFile } from '@/shared/ui/icons';
import ProductCard, { ProductCover } from '@/shared/ui/ProductCard';
import { useToast } from '@/shared/ui/Toast';
import styles from './LiveTestCard.module.css';

export const at = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** "Remind me" for a live test that hasn't started; signed out, it asks to sign in first. */
export function RemindMe({ live, className }: { live: LiveTest; className?: string }) {
  const { user } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const toast = useToast();
  const mine = useMyLiveRegistrations();
  const register = useRegisterForLiveTest();
  const on = mine.isRegistered(live._id);
  const toggle = () => {
    if (!user) return openSignIn({ reason: 'get a reminder for this live test' });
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

/** The live card's cover: its state, when it is, and a real countdown (allowed: it's to a real start time). */
export function LiveCover({ state, when, count }: { state: LiveState; when: string; count: string }) {
  const live = state === 'open' || state === 'running';
  return (
    <ProductCover tone={state === 'open' ? 'live' : 'navy'}>
      <span className={cx(styles.state, live && styles.stateLive)}>
        {live && <span className={styles.dot} aria-hidden="true" />}
        {LIVE_STATE_LABEL[state]}
      </span>
      <span className={styles.when}>{when}</span>
      <span className={styles.count} aria-live="off">
        {count}
      </span>
    </ProductCover>
  );
}

// A live mock test on the mock tests page, in the shared ProductCard: when it is with a countdown, what
// the paper is, who can take it, and the one thing to do now (set a reminder, join while entry is open).
export default function LiveTestCard({ live }: { live: LiveTest }) {
  const now = useNow(1000);
  const state = liveStateOf(live, now);
  const open = live.isFree || live.series?.isFree;
  return (
    <li>
      <ProductCard
        href={`/mock-tests/live/${live._id}`}
        title={live.title}
        kind="Live mock test"
        eyebrow={live.number ? `Live test ${live.number.index} of ${live.number.total}` : undefined}
        cover={
          <LiveCover
            state={state}
            when={at(live.startsAt)}
            count={
              state === 'scheduled'
                ? `Starts in ${countdown(live.startsAt, now)}`
                : state === 'open'
                  ? `Entry closes in ${countdown(live.entryClosesAt, now)}`
                  : state === 'running'
                    ? `Ends in ${countdown(live.endsAt, now)}`
                    : 'The rank list is out'
            }
          />
        }
        byline={live.series ? { text: live.series.title } : undefined}
        facts={[
          { icon: <IconFile />, label: `${live.test.questionCount} questions` },
          { icon: <IconChart />, label: `${live.test.totalMarks} marks` },
          { icon: <IconClock />, label: formatDurationShort(live.test.durationMinutes) },
        ]}
        status={{ text: open ? 'Free to join' : live.series ? 'For live series buyers' : 'For series students', tone: open ? 'success' : 'muted' }}
        cta={state === 'ended' ? 'See results' : 'Details'}
        action={
          state === 'scheduled' ? (
            <RemindMe live={live} />
          ) : state === 'open' ? (
            <Link href={`/test/instructions/${live.test._id}?live=${live._id}`} className={styles.join}>
              Join now
              <IconArrowRight className={styles.arrow} />
            </Link>
          ) : undefined
        }
      />
    </li>
  );
}
