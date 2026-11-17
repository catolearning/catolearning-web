'use client';

import Link from 'next/link';
import { StatCard, StatGrid } from '@/features/dashboard';
import { useTestStats } from '@/features/tests';
import { IconChart, IconStudents, IconTests } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import styles from './EducatorTestResultsView.module.css';

// How students do on one of the educator's tests, counts only (no names, no ranks): enough to see if
// it's pitched right, and which questions may be unclear.
export default function EducatorTestResultsView({ testId }: { testId: string }) {
  const statsQuery = useTestStats(testId);
  return (
    <QueryState queries={[statsQuery]}>
      {(stats) => {
        const peak = Math.max(1, ...stats.spread);
        return (
          <div className={styles.page}>
            <Link href={`/educator/tests/${testId}`} className={styles.back}>
              ← Back to the test
            </Link>
            <StatGrid>
              <StatCard icon={IconTests} label={stats.attempts === 1 ? 'Attempt' : 'Attempts'} value={stats.attempts} />
              <StatCard icon={IconStudents} label={stats.students === 1 ? 'Student' : 'Students'} value={stats.students} />
              <StatCard icon={IconChart} label={`Average (top ${stats.top ?? '—'}) of ${stats.totalMarks}`} value={stats.average ?? '—'} />
            </StatGrid>

            <section className={styles.card} aria-labelledby="spread">
              <h2 id="spread" className={styles.heading}>
                How scores spread
              </h2>
              {stats.attempts ? (
                <ol className={styles.bars}>
                  {stats.spread.map((n, i) => (
                    <li key={i} className={styles.bar}>
                      <span className={styles.barLabel}>{`${i * 10}–${i * 10 + 10}%`}</span>
                      <span className={styles.track}>
                        <span className={styles.fill} style={{ transform: `scaleX(${n / peak})` }} />
                      </span>
                      <span className={styles.count}>{n}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={styles.muted}>No one has submitted this test yet.</p>
              )}
            </section>

            <section className={styles.card} aria-labelledby="missed">
              <h2 id="missed" className={styles.heading}>
                Questions most students get wrong
              </h2>
              <p className={styles.muted}>Worth a second look: the answer key, or wording that could be read two ways. Only questions at least 3 students answered.</p>
              {stats.mostMissed.length ? (
                <ol className={styles.missed}>
                  {stats.mostMissed.map((q) => (
                    <li key={q.questionId}>
                      <span className={styles.percent}>{`${q.wrongPercent}% wrong`}</span>
                      <span>{q.text || 'An image question'}</span>
                      <span className={styles.muted}>{` (${q.tried} answered)`}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={styles.muted}>Nothing stands out yet.</p>
              )}
            </section>
          </div>
        );
      }}
    </QueryState>
  );
}
