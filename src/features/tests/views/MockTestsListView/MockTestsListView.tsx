'use client';

import Link from 'next/link';
import { useAuth } from '@/features/auth';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useMockTests } from '@/features/tests/queries/mockTests';
import type { AttemptSummary, MockTestSummary } from '@/features/tests/types';
import Badge from '@/shared/ui/Badge';
import EmptyState from '@/shared/ui/EmptyState';
import { IconClock } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { formatDurationShort } from '@/shared/lib/format';
import styles from './MockTestsListView.module.css';

function TestCard({ test, attempts }: { test: MockTestSummary; attempts: AttemptSummary[] }) {
  const submitted = attempts.filter((a) => a.submittedAt);
  const best = submitted.length ? Math.max(...submitted.map((a) => a.score ?? 0)) : null;
  const inProgress = attempts.some((a) => !a.submittedAt);
  return (
    <li className={styles.card}>
      <div className={styles.cardTop}>
        <h2 className={styles.cardTitle}>
          <Link href={`/mock-tests/${test.slug}`} className={styles.cardLink}>
            {test.title}
          </Link>
        </h2>
        {inProgress ? <Badge tone="warning">In progress</Badge> : best !== null && <Badge tone="success">Best {best}/{test.totalMarks}</Badge>}
      </div>
      {test.description && <p className={styles.description}>{test.description}</p>}
      <ul className={styles.facts}>
        <li>{test.questionCount} questions</li>
        <li>{test.totalMarks} marks</li>
        <li>
          <IconClock className={styles.factIcon} /> {formatDurationShort(test.durationMinutes)}
        </li>
      </ul>
      <p className={styles.sections}>{test.sections.map((s) => `${s.title} (${s.questionCount})`).join(' · ')}</p>
    </li>
  );
}

// Every published UGC NET mock test, with the student's best score on each.
export default function MockTestsListView() {
  const testsQuery = useMockTests();
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  const attempts = user ? (attemptsQuery.data ?? []) : [];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>UGC NET Mock Tests</h1>
      <p className={styles.intro}>
        Practise in the real exam format: a timer, sections, a question palette and mark-for-review. You get your score, rank and every answer explained
        when you submit. Free for every signed-in student.
      </p>
      <QueryState queries={[testsQuery]}>
        {(tests) =>
          tests.length ? (
            <ul className={styles.grid}>
              {tests.map((test) => (
                <TestCard key={test._id} test={test} attempts={attempts.filter((a) => a.testId === test._id)} />
              ))}
            </ul>
          ) : (
            <EmptyState className={styles.empty}>New mock tests are on their way. Check back soon.</EmptyState>
          )
        }
      </QueryState>
    </div>
  );
}
