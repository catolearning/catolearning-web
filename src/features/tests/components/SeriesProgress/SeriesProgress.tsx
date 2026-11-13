import type { AttemptSummary, MockTestSummary } from '@/features/tests/types';
import { formatDate } from '@/shared/lib/format';
import styles from './SeriesProgress.module.css';

/** The chart's drawing box; it scales to the column. */
const W = 600;
const H = 180;
const PAD = 28;
/** "Losing the most marks" lists at most this many sections. */
const WEAK = 4;

interface Props {
  tests: MockTestSummary[];
  /** The student's submitted attempts at this series' tests. */
  attempts: AttemptSummary[];
}

// A student's progress through a test series: their score (as a percentage) on every test they
// submitted, in the order they took them, and the sections where they lose the most marks across
// all of them (sections with the same name in different tests count together).
export default function SeriesProgress({ tests, attempts }: Props) {
  const byId = new Map(tests.map((t) => [t._id, t]));
  const taken = attempts
    .filter((a) => a.submittedAt && byId.has(a.testId))
    .sort((a, b) => a.submittedAt!.localeCompare(b.submittedAt!))
    .map((a) => ({ attempt: a, test: byId.get(a.testId)!, percent: a.totalMarks ? Math.round(((a.score ?? 0) / a.totalMarks) * 100) : 0 }));
  if (!taken.length) return null;

  const sections = new Map<string, { correct: number; wrong: number; skipped: number }>();
  for (const { attempt, test } of taken) {
    for (const s of attempt.sectionScores) {
      const title = test.sections.find((x) => x.id === s.sectionId)?.title ?? 'Other';
      const entry = sections.get(title) ?? { correct: 0, wrong: 0, skipped: 0 };
      entry.correct += s.correct;
      entry.wrong += s.wrong;
      entry.skipped += s.unattempted;
      sections.set(title, entry);
    }
  }
  const weakest = [...sections]
    .map(([title, s]) => ({ title, ...s, total: s.correct + s.wrong + s.skipped, accuracy: s.correct + s.wrong ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : 0 }))
    .filter((s) => s.total > 0)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, WEAK);

  const x = (i: number) => (taken.length === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (taken.length - 1));
  const y = (percent: number) => H - PAD - ((H - PAD * 2) * percent) / 100;
  const best = Math.max(...taken.map((t) => t.percent));
  const first = taken[0].percent;
  const last = taken.at(-1)!.percent;

  return (
    <section className={styles.section} aria-labelledby="progress-heading">
      <h2 id="progress-heading" className={styles.heading}>
        Your progress
      </h2>
      <p className={styles.lead}>
        {taken.length === 1
          ? `You've taken 1 test: ${first}%.`
          : `${taken.length} tests taken · best ${best}% · ${last > first ? `up ${last - first} points since your first` : last < first ? `down ${first - last} points since your first` : 'level with your first'}`}
      </p>

      <figure className={styles.chart}>
        <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label={`Score by test taken: ${taken.map((t) => `${t.percent}%`).join(', ')}`}>
          {[0, 50, 100].map((p) => (
            <g key={p}>
              <line x1={PAD} x2={W - PAD} y1={y(p)} y2={y(p)} className={styles.grid} />
              <text x={4} y={y(p) + 4} className={styles.axis}>
                {p}%
              </text>
            </g>
          ))}
          {taken.length > 1 && <polyline points={taken.map((t, i) => `${x(i)},${y(t.percent)}`).join(' ')} className={styles.line} />}
          {taken.map((t, i) => (
            <g key={t.attempt._id}>
              <circle cx={x(i)} cy={y(t.percent)} r={6} className={styles.dot} />
              <text x={x(i)} y={y(t.percent) - 12} textAnchor="middle" className={styles.value}>
                {t.percent}%
              </text>
            </g>
          ))}
        </svg>
        <figcaption className="sr-only">Your score on each test, in the order you took them.</figcaption>
      </figure>
      {/* The same numbers as a list, so they're readable without the chart. */}
      <ol className={styles.list}>
        {taken.map((t) => (
          <li key={t.attempt._id}>
            <span className={styles.listTitle}>{t.test.title}</span>
            <span className={styles.listMeta}>{`${formatDate(t.attempt.submittedAt!)} · ${t.attempt.score}/${t.attempt.totalMarks} (${t.percent}%)`}</span>
          </li>
        ))}
      </ol>

      {weakest.length > 1 && (
        <div className={styles.weak}>
          <h3 className={styles.subheading}>Where you lose the most marks</h3>
          <ul className={styles.weakList}>
            {weakest.map((s) => (
              <li key={s.title} className={styles.weakRow}>
                <span className={styles.weakTitle}>{s.title}</span>
                <span className={styles.track} aria-hidden="true">
                  <span className={styles.fill} style={{ transform: `scaleX(${s.correct / s.total})` }} />
                </span>
                <span className={styles.weakMeta}>{`${s.correct} of ${s.total} right · ${s.wrong} wrong · ${s.skipped} skipped`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
