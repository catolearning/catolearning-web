'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { UseQueryResult } from '@tanstack/react-query';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useLiveTests, useMockTestAccess, useMockTests, useMyLiveRegistrations, useTestSeriesList } from '@/features/tests/queries/mockTests';
import LiveTestCard from '@/features/tests/components/LiveTestCard';
import { useNow } from '@/features/tests/lib/live';
import type { AttemptSummary, LiveTest, MockTestSummary, TestSeries } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatDate, formatTime } from '@/shared/lib/format';
import { IconArrowRight, IconTests } from '@/shared/ui/icons';
import card from './card.module.css';
import styles from './MyTests.module.css';

/** "Recent test results" shows at most this many. */
const RECENT = 5;

export interface MyTestsData {
  /** The published series the student has, bought or with a course. */
  series: TestSeries[];
  tests: MockTestSummary[];
  attempts: AttemptSummary[];
  /** Live tests still to come (or running) that the student can join: their live series', or ones they asked to be reminded of. */
  lives: LiveTest[];
}

/** Upcoming live tests on My learning show at most this many. */
const LIVES = 3;

/**
 * Everything "My tests" needs, as one query-like value, so My Enrollments can wait for it with
 * its own data in one QueryState (the section then never pushes the page down as it arrives).
 */
export function useMyTests(): Pick<UseQueryResult<MyTestsData>, 'data' | 'error' | 'isPending' | 'refetch'> {
  const seriesQuery = useTestSeriesList();
  const testsQuery = useMockTests();
  const attemptsQuery = useMyAttempts();
  const livesQuery = useLiveTests();
  const registrations = useMyLiveRegistrations();
  const access = useMockTestAccess();
  // A minute is fine-grained enough to drop a live test once it has ended.
  const now = useNow(60_000);
  const queries = [seriesQuery, testsQuery, attemptsQuery, livesQuery, registrations];
  const isPending = queries.some((q) => q.isPending) || access.isPending;
  const lives = (livesQuery.data ?? [])
    .filter((l) => Date.parse(l.endsAt) > now && ((l.series && access.ownsLiveSeries(l.series._id)) || registrations.isRegistered(l._id)))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, LIVES);
  return {
    isPending,
    error: queries.find((q) => q.error)?.error ?? null,
    refetch: (() => Promise.all(queries.map((q) => q.refetch()))) as unknown as UseQueryResult<MyTestsData>['refetch'],
    data: isPending
      ? undefined
      : { series: (seriesQuery.data ?? []).filter((s) => access.ownsSeries(s._id)), tests: testsQuery.data ?? [], attempts: attemptsQuery.data ?? [], lives },
  };
}

const percentOf = (a: AttemptSummary) => (a.totalMarks ? Math.round(((a.score ?? 0) / a.totalMarks) * 100) : 0);

// One series the student has: how far through it they are, their best score in it, and the
// next test to take (the first one not taken yet), like a course card on this page.
function SeriesProgressCard({ series, attempts, includedWith }: { series: TestSeries; attempts: AttemptSummary[]; includedWith: string | null }) {
  const submitted = attempts.filter((a) => a.submittedAt && series.tests.some((t) => t._id === a.testId));
  const taken = new Set(submitted.map((a) => a.testId));
  const total = series.tests.length;
  const done = series.tests.filter((t) => taken.has(t._id)).length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const best = submitted.length ? Math.max(...submitted.map(percentOf)) : null;
  const next = series.tests.find((t) => !taken.has(t._id));
  const status = done === 0 ? 'new' : done === total ? 'completed' : 'progress';
  const action = next ? { href: `/test/instructions/${next._id}`, label: done ? 'Next test' : 'Start first test' } : { href: `/mock-tests/series/${series.slug}`, label: 'Practice again' };

  return (
    <article className={card.card}>
      <Link href={`/mock-tests/series/${series.slug}`} className={card.thumb} tabIndex={-1} aria-hidden="true">
        {series.thumbnail ? (
          <Image src={series.thumbnail} alt="" width={1280} height={720} sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 112px" className={card.image} />
        ) : (
          <span className={cx(card.image, styles.cover)}>
            <IconTests />
          </span>
        )}
      </Link>
      <div className={card.body}>
        <p className={cx(card.status, status === 'completed' ? card.statusCompleted : status === 'progress' ? card.statusProgress : card.statusNew)}>
          {status === 'completed' ? 'All tests taken' : status === 'progress' ? 'In progress' : 'Not started'}
        </p>
        <h3 className={card.title}>{series.title}</h3>
        <p className={card.meta}>{includedWith ? `Included with ${includedWith}` : series.exam || 'Test series'}</p>
        <div className={card.progress}>
          <span className={card.track} aria-hidden="true">
            <span className={cx(card.fill, status === 'completed' && card.fillDone)} style={{ transform: `scaleX(${percent / 100})` }} />
          </span>
          <span className={card.progressText}>
            {`${done} of ${total} tests taken`}
            {best !== null && ` · best ${best}%`}
          </span>
        </div>
        <div className={card.actions}>
          <Link href={action.href} className={card.primary}>
            {action.label}
            <IconArrowRight className={card.actionIcon} />
            <span className="sr-only">: {next?.title ?? series.title}</span>
          </Link>
          <Link href={`/mock-tests/series/${series.slug}`} className={card.secondary}>
            All tests
            <span className="sr-only"> in {series.title}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

interface MyTestsProps {
  data: MyTestsData;
  /** The student's courses (id → title), to say which course a series came with. */
  courseTitles: Map<string, string>;
  className?: string;
}

// The test side of My Enrollments: the series the student has, with progress, and their latest
// results. Someone with neither gets one line pointing to the mock tests.
export default function MyTests({ data, courseTitles, className }: MyTestsProps) {
  const { series, tests, attempts } = data;
  const titles = new Map(tests.map((t) => [t._id, t]));
  const recent = attempts.filter((a) => a.submittedAt).sort((a, b) => b.submittedAt!.localeCompare(a.submittedAt!)).slice(0, RECENT);

  if (!series.length && !recent.length) {
    return (
      <section className={cx(styles.section, className)} aria-labelledby="my-tests">
        <h2 id="my-tests" className={styles.title}>
          Your test series
        </h2>
        <p className={styles.none}>
          {'Practice with full mock tests in the real exam format. '}
          <Link href="/mock-tests" className={styles.link}>
            Browse test series
          </Link>
        </p>
      </section>
    );
  }

  return (
    <>
      {series.length > 0 && (
        <section className={cx(styles.section, className)} aria-labelledby="my-tests">
          <div className={styles.head}>
            <h2 id="my-tests" className={styles.title}>
              Your test series
            </h2>
            <Link href="/mock-tests" className={styles.link}>
              All test series
            </Link>
          </div>
          <div className={styles.grid}>
            {series.map((s) => (
              <SeriesProgressCard key={s._id} series={s} attempts={attempts} includedWith={s.courseIds.map((id) => courseTitles.get(id)).find(Boolean) ?? null} />
            ))}
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section className={cx(styles.section, !series.length && className)} aria-labelledby="my-results">
          <div className={styles.head}>
            <h2 id="my-results" className={styles.title}>
              Recent test results
            </h2>
            {recent.some((a) => (a.wrong ?? 0) > 0) && (
              <Link href="/my-mistakes" className={styles.link}>
                Revise your mistakes
              </Link>
            )}
          </div>
          <ol className={styles.results}>
            {recent.map((a) => {
              const test = titles.get(a.testId);
              return (
                <li key={a._id} className={styles.result}>
                  <span className={styles.resultText}>
                    <span className={styles.resultTitle}>{test?.title ?? 'Mock test'}</span>
                    <span className={styles.resultMeta}>{formatDate(a.submittedAt!)}</span>
                  </span>
                  <span className={styles.score}>
                    <strong>{a.score ?? 0}</strong>/{a.totalMarks}
                    <span className={styles.percent}>{percentOf(a)}%</span>
                  </span>
                  <Link href={`/test-results/${a._id}`} className={styles.link}>
                    View result
                    <span className="sr-only"> of {test?.title ?? 'this test'}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </>
  );
}

/** A test the student started and hasn't submitted, with time still on its clock. */
export function openAttemptOf(data: MyTestsData, now: number) {
  return data.attempts.filter((a) => !a.submittedAt && Date.parse(a.deadline) > now).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null;
}

// Top of My learning: a test left running (the tab closed mid-exam) is the most urgent thing on the
// page, since its clock keeps going. The server owns the deadline, so the time shown is its own.
export function ResumeTest({ data, className }: { data: MyTestsData; className?: string }) {
  const now = useNow(30_000);
  const open = openAttemptOf(data, now);
  if (!open) return null;
  const title = data.tests.find((t) => t._id === open.testId)?.title ?? 'your mock test';
  return (
    <div className={cx(styles.resume, className)} role="status">
      <span className={styles.resumeIcon} aria-hidden="true">
        <IconTests />
      </span>
      <p className={styles.resumeText}>
        <strong>You have a test in progress: {title}.</strong>{' '}
        <span>{`Its time runs until ${formatTime(open.deadline)}, so pick it up before then.`}</span>
      </p>
      <Link href={`/test/${open._id}`} className={styles.resumeButton}>
        Resume test
        <IconArrowRight className={card.actionIcon} />
      </Link>
    </div>
  );
}

// Live tests the student can join next: their live series' papers and the ones they asked a reminder for.
export function MyLiveTests({ data, className }: { data: MyTestsData; className?: string }) {
  if (!data.lives.length) return null;
  return (
    <section className={cx(styles.section, className)} aria-labelledby="my-live-tests">
      <div className={styles.head}>
        <h2 id="my-live-tests" className={styles.title}>
          Your live tests
        </h2>
        <Link href="/mock-tests" className={styles.link}>
          All live tests
        </Link>
      </div>
      <ul className={styles.liveGrid}>
        {data.lives.map((live) => (
          <LiveTestCard key={live._id} live={live} />
        ))}
      </ul>
    </section>
  );
}
