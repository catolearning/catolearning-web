'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { formatTimeTaken } from '@/features/tests/lib/examState';
import { useMockTest, useTestAttempts } from '@/features/tests/queries/mockTests';
import type { AdminAttempt } from '@/features/tests/types';
import Pagination, { usePaging } from '@/shared/data-table/Pagination';
import PersonCell from '@/shared/data-table/PersonCell';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import SearchInput from '@/shared/ui/SearchInput';
import { formatDateTime } from '@/shared/lib/format';
import styles from './MockTestAttemptsView.module.css';

type StatusFilter = 'all' | AdminAttempt['status'];

const STATUS: Record<AdminAttempt['status'], { label: string; tone: 'info' | 'success' | 'warning' }> = {
  in_progress: { label: 'In progress', tone: 'info' },
  submitted: { label: 'Submitted', tone: 'success' },
  time_up: { label: 'Time up', tone: 'warning' },
};

const pct = (score: number, total: number) => (total ? `${Math.round((score / total) * 100)}%` : '');
const round1 = (n: number) => Math.round(n * 10) / 10;

function Summary({ attempts }: { attempts: AdminAttempt[] }) {
  const done = attempts.filter((a) => a.score !== null);
  const scores = done.map((a) => a.score!);
  const total = attempts[0]?.totalMarks ?? 0;
  const stats = [
    { label: 'Students', value: new Set(attempts.map((a) => a.student._id)).size },
    { label: 'Attempts', value: attempts.length },
    { label: 'In progress now', value: attempts.filter((a) => a.status === 'in_progress').length },
    { label: 'Average score', value: scores.length ? `${round1(scores.reduce((s, x) => s + x, 0) / scores.length)} / ${total}` : '—' },
    { label: 'Highest score', value: scores.length ? `${Math.max(...scores)} / ${total}` : '—' },
  ];
  return (
    <dl className={styles.stats}>
      {stats.map((s) => (
        <div key={s.label} className={styles.stat}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AttemptsTable({ attempts }: { attempts: AdminAttempt[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [firstOnly, setFirstOnly] = useState(false);
  const paging = usePaging();
  const topRef = useRef<HTMLDivElement>(null);
  // A new search or filter starts at page 1.
  const narrow = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    paging.setPage(1);
  };
  const q = query.trim().toLowerCase();
  const shown = attempts.filter(
    (a) =>
      (status === 'all' || a.status === status) &&
      (!firstOnly || a.attemptNumber === 1) &&
      (!q || a.student.name.toLowerCase().includes(q) || a.student.email.toLowerCase().includes(q)),
  );
  // Ranks come with each attempt from the server, so they stay right on every page.
  const pageCount = Math.max(1, Math.ceil(shown.length / paging.pageSize));
  const page = Math.min(paging.page, pageCount);
  const pageRows = shown.slice((page - 1) * paging.pageSize, page * paging.pageSize);

  return (
    <>
      <div className={styles.filters}>
        <SearchInput value={query} onChange={narrow(setQuery)} placeholder="Search by name or email…" className={styles.search} />
        <select value={status} onChange={(e) => narrow(setStatus)(e.target.value as StatusFilter)} className={styles.select} aria-label="Status">
          <option value="all">All statuses</option>
          <option value="in_progress">In progress</option>
          <option value="submitted">Submitted</option>
          <option value="time_up">Time up</option>
        </select>
        <label className={styles.check}>
          <input type="checkbox" checked={firstOnly} onChange={(e) => narrow(setFirstOnly)(e.target.checked)} /> First attempts only (ranked)
        </label>
      </div>

      <div ref={topRef} className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Student</th>
              <th scope="col">Attempt</th>
              <th scope="col">Status</th>
              <th scope="col">Score</th>
              <th scope="col">Correct / wrong / not answered</th>
              <th scope="col">Time taken</th>
              <th scope="col">Started</th>
              <th scope="col">Rank</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((a) => (
              <tr key={a._id}>
                <td>
                  <PersonCell imageUrl={a.student.imageUrl} name={a.student.name || a.student.email} />
                  <span className={styles.email}>{a.student.email}</span>
                </td>
                <td className={styles.nowrap}>{a.attemptNumber === 1 ? '1st' : `${a.attemptNumber}${a.attemptNumber === 2 ? 'nd' : a.attemptNumber === 3 ? 'rd' : 'th'}`}</td>
                <td>
                  <Badge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</Badge>
                </td>
                <td className={styles.nowrap}>
                  {a.score !== null ? (
                    <>
                      <strong>
                        {a.score} / {a.totalMarks}
                      </strong>{' '}
                      <span className={styles.muted}>{pct(a.score, a.totalMarks)}</span>
                    </>
                  ) : (
                    <span className={styles.muted}>
                      {a.answeredCount} of {a.questionCount} answered
                    </span>
                  )}
                </td>
                <td className={styles.nowrap}>{a.correct !== null ? `${a.correct} / ${a.wrong} / ${a.unattempted}` : '—'}</td>
                <td className={styles.nowrap}>{a.timeTakenSeconds !== null ? formatTimeTaken(a.timeTakenSeconds) : '—'}</td>
                <td className={styles.nowrap}>{formatDateTime(a.startedAt)}</td>
                <td className={styles.nowrap}>{a.rank ? `#${a.rank}` : <span className={styles.muted}>{a.attemptNumber > 1 ? 'retake' : '—'}</span>}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={8} className={styles.empty}>
                  {attempts.length ? 'No attempts match these filters.' : 'Nobody has taken this test yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination total={shown.length} page={page} pageSize={paging.pageSize} onPage={paging.setPage} onPageSize={paging.setPageSize} noun="attempts" topRef={topRef} />
    </>
  );
}

// Who took a mock test and how each attempt stands (/admin/mock-tests/[id]/attempts):
// in progress, submitted or ended by the clock, with scores and leaderboard ranks.
export default function MockTestAttemptsView({ testId }: { testId: string }) {
  const testQuery = useMockTest(testId);
  const attemptsQuery = useTestAttempts(testId);

  return (
    <div className={styles.page}>
      <Link href={`/admin/mock-tests/${testId}`} className={styles.back}>
        ← Back to the test
      </Link>
      <QueryState queries={[testQuery, attemptsQuery]}>
        {(test, attempts) => (
          <>
            <div>
              <h1 className={styles.title}>Attempts: {test.title}</h1>
              <p className={styles.muted}>
                {test.questionCount} questions · {test.totalMarks} marks · {test.durationMinutes} min. Only each student&apos;s first attempt is ranked. Updates every 30
                seconds.
              </p>
            </div>
            <Summary attempts={attempts} />
            <AttemptsTable attempts={attempts} />
          </>
        )}
      </QueryState>
    </div>
  );
}
