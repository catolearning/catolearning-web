'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import CourseOffer from '@/features/tests/components/CourseOffer';
import Leaderboard from '@/features/tests/components/Leaderboard';
import RichText from '@/features/tests/components/RichText';
import ShareScore from '@/features/tests/components/ShareScore';
import { formatTimeTaken } from '@/features/tests/lib/examState';
import { OPTION_LETTERS } from '@/features/tests/lib/sections';
import { useAttempt, useMyAttempts } from '@/features/tests/queries/attempts';
import { useMockTestAccess, useTestSeriesList } from '@/features/tests/queries/mockTests';
import type { ImagePosition, ReviewQuestion, SubmittedAttempt } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import Spinner from '@/shared/ui/Spinner';
import cx from '@/shared/lib/cx';
import { formatDateTime } from '@/shared/lib/format';
import styles from './ResultView.module.css';

type Filter = 'all' | 'correct' | 'wrong' | 'skipped';

const outcomeOf = (q: ReviewQuestion): Exclude<Filter, 'all'> => (q.chosenIndex === null ? 'skipped' : q.chosenIndex === q.correctIndex ? 'correct' : 'wrong');

const OUTCOME_LABELS = { correct: 'Correct', wrong: 'Wrong', skipped: 'Not answered' };

function ReviewItem({ question, number }: { question: ReviewQuestion; number: number }) {
  const outcome = outcomeOf(question);
  // The image where the admin placed it: above the question, between it and the options, or below them.
  const figureAt = (at: ImagePosition) =>
    question.imageUrl &&
    (question.imagePosition ?? 'belowText') === at && (
      <Image
        src={question.imageUrl}
        alt={question.text ? 'Figure for this question' : `Question ${number} with its options`}
        width={950}
        height={350}
        sizes="(min-width: 1024px) 800px, 100vw"
        className={styles.figure}
      />
    );
  return (
    <li className={styles.reviewItem}>
      <div className={styles.reviewHead}>
        <h3 className={styles.reviewNumber}>Question {number}</h3>
        <span className={cx(styles.outcome, styles[outcome])}>{OUTCOME_LABELS[outcome]}</span>
      </div>
      {figureAt('aboveText')}
      {question.text && <RichText text={question.text} className={styles.questionText} />}
      {figureAt('belowText')}
      <ul className={styles.options}>
        {question.options.map((option, i) => {
          const isCorrect = i === question.correctIndex;
          const isChosen = i === question.chosenIndex;
          return (
            <li key={i} className={cx(styles.option, isCorrect && styles.optionCorrect, isChosen && !isCorrect && styles.optionWrong)}>
              <span className={styles.optionLetter}>{OPTION_LETTERS[i]}.</span>
              <RichText inline text={option || `Option ${OPTION_LETTERS[i]}`} className={styles.optionText} />
              {(isCorrect || isChosen) && (
                <span className={styles.optionTag}>
                  {isCorrect && isChosen ? 'Your answer · correct' : isCorrect ? 'Correct answer' : 'Your answer'}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {figureAt('belowOptions')}
      {question.explanation && (
        <div className={styles.explanation}>
          <strong>Explanation</strong>
          <RichText text={question.explanation} className={styles.explanationText} />
        </div>
      )}
    </li>
  );
}

const accuracyOf = (s: { correct: number; wrong: number }) => (s.correct + s.wrong ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : null);

// Where the student stands against everyone's first attempt, and which section to work on next.
function HowYouCompare({ attempt }: { attempt: SubmittedAttempt }) {
  const { comparison, test } = attempt;
  if (!comparison || comparison.students < 2) return null;
  const total = attempt.totalMarks || 1;
  const bars = [
    { label: 'You', value: attempt.score ?? 0, mine: true },
    { label: `Average of ${comparison.students}`, value: comparison.averageScore, mine: false },
    { label: 'Top score', value: comparison.topScore, mine: false },
  ];
  const sectionTitle = (id: string) => test.sections.find((s) => s.id === id)?.title ?? 'Section';
  // Sections the student answered in, by their accuracy: the best is a strength, the worst the focus.
  const rated = attempt.sectionScores
    .map((s) => ({ id: s.sectionId, accuracy: accuracyOf(s) }))
    .filter((s): s is { id: string; accuracy: number } => s.accuracy !== null)
    .sort((a, b) => b.accuracy - a.accuracy);
  const strongest = rated.length > 1 ? rated[0] : null;
  const focus = rated.length > 1 && rated.at(-1)!.accuracy < rated[0].accuracy ? rated.at(-1)! : null;
  const gap = Math.round(((attempt.score ?? 0) - comparison.averageScore) * 10) / 10;

  return (
    <section className={styles.compare} aria-labelledby="compare-heading">
      <h2 id="compare-heading" className={styles.heading}>
        How you compare
      </h2>
      <p className={styles.compareLead}>
        {gap > 0 ? `${gap} marks above the average` : gap < 0 ? `${-gap} marks below the average` : 'Right on the average'}
        {` of ${comparison.students} students' first attempts.`}
      </p>
      <ul className={styles.bars}>
        {bars.map((b) => (
          <li key={b.label} className={styles.barRow}>
            <span className={styles.barLabel}>{b.label}</span>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={cx(styles.barFill, b.mine && styles.barMine)} style={{ transform: `scaleX(${Math.max(0, Math.min(1, b.value / total))})` }} />
            </span>
            <span className={styles.barValue}>{`${b.value} / ${attempt.totalMarks}`}</span>
          </li>
        ))}
      </ul>
      {(strongest || focus) && (
        <div className={styles.insights}>
          {strongest && (
            <p className={styles.insightGood}>
              <strong>Strongest:</strong> {`${sectionTitle(strongest.id)}, ${strongest.accuracy}% of your answers right`}
            </p>
          )}
          {focus && (
            <p className={styles.insightFocus}>
              <strong>Focus on:</strong> {`${sectionTitle(focus.id)}, ${focus.accuracy}% of your answers right`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// The next test to take after this one: the first not yet taken in a series the student owns
// that includes this test, so practice carries on through the series instead of stopping here.
function useNextInSeries(testId: string) {
  const seriesQuery = useTestSeriesList();
  const access = useMockTestAccess();
  const attemptsQuery = useMyAttempts();
  const series = seriesQuery.data?.find((s) => access.ownsSeries(s._id) && s.tests.some((t) => t._id === testId));
  if (!series || !attemptsQuery.data) return null;
  const taken = new Set(attemptsQuery.data.filter((a) => a.submittedAt).map((a) => a.testId));
  const next = series.tests.find((t) => t._id !== testId && !taken.has(t._id));
  return next ? { test: next, series } : null;
}

function Result({ attempt }: { attempt: SubmittedAttempt }) {
  // A live attempt before its live test ends: the time its rank opens.
  const rankAt = attempt.rankAt && new Date(attempt.rankAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const [filter, setFilter] = useState<Filter>('all');
  const { test } = attempt;
  const sectionTitle = (id: string) => test.sections.find((s) => s.id === id)?.title ?? '';
  const answered = (attempt.correct ?? 0) + (attempt.wrong ?? 0);
  const accuracy = answered ? Math.round(((attempt.correct ?? 0) / answered) * 100) : 0;
  const counts = { all: attempt.questions.length, correct: attempt.correct ?? 0, wrong: attempt.wrong ?? 0, skipped: attempt.unattempted ?? 0 };
  const numbered = attempt.questions.map((q, i) => ({ q, number: i + 1 })).filter(({ q }) => filter === 'all' || outcomeOf(q) === filter);
  const next = useNextInSeries(test._id);
  // A live test's paper may not be public: its pages are the live test's, and a retake goes through its instructions.
  const testPage = attempt.liveTestId ? `/mock-tests/live/${attempt.liveTestId}` : `/mock-tests/${test.slug}`;
  const retake = attempt.liveTestId ? `/test/instructions/${test._id}?live=${attempt.liveTestId}` : `/mock-tests/${test.slug}`;

  return (
    <div className={styles.page}>
      <Link href={testPage} className={styles.back}>
        ← {test.title}
      </Link>
      <h1 className={styles.title}>Your result</h1>
      <p className={styles.meta}>Submitted {attempt.submittedAt && formatDateTime(attempt.submittedAt)}</p>

      <section className={styles.scoreCard} aria-label="Score">
        <div className={styles.bigScore}>
          <span className={styles.scoreValue}>{attempt.score}</span>
          <span className={styles.scoreTotal}>/ {attempt.totalMarks}</span>
        </div>
        <dl className={styles.stats}>
          <div>
            <dt>Rank</dt>
            <dd>{attempt.rank ? `#${attempt.rank} of ${attempt.rankedCount}` : rankAt ? `At ${rankAt}` : '—'}</dd>
          </div>
          <div>
            <dt>Percentile</dt>
            <dd>{attempt.percentile ?? '—'}</dd>
          </div>
          <div>
            <dt>Correct</dt>
            <dd className={styles.correctText}>{attempt.correct}</dd>
          </div>
          <div>
            <dt>Wrong</dt>
            <dd className={styles.wrongText}>{attempt.wrong}</dd>
          </div>
          <div>
            <dt>Not answered</dt>
            <dd>{attempt.unattempted}</dd>
          </div>
          <div>
            <dt>Accuracy</dt>
            <dd>{accuracy}%</dd>
          </div>
          <div>
            <dt>Time taken</dt>
            <dd>{attempt.timeTakenSeconds !== null ? formatTimeTaken(attempt.timeTakenSeconds) : '—'}</dd>
          </div>
        </dl>
        {rankAt ? (
          <p className={styles.rankNote}>{`This was a live test: your rank and the rank list open at ${rankAt}, when it ends for everyone.`}</p>
        ) : (
          !attempt.isRanked && <p className={styles.rankNote}>This was a retake. Only your first attempt counts for the leaderboard.</p>
        )}
      </section>

      <HowYouCompare attempt={attempt} />

      {test.courseId && <CourseOffer test={test} />}

      <section>
        <h2 className={styles.heading}>By section</h2>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col">Score</th>
                <th scope="col">Correct</th>
                <th scope="col">Wrong</th>
                <th scope="col">Not answered</th>
                <th scope="col">Accuracy</th>
                {attempt.comparison && attempt.comparison.students > 1 && (
                  <>
                    <th scope="col">Average</th>
                    <th scope="col">Top</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {attempt.sectionScores.map((s) => {
                const section = test.sections.find((x) => x.id === s.sectionId);
                return (
                  <tr key={s.sectionId}>
                    <td>{sectionTitle(s.sectionId)}</td>
                    <td className={styles.strong}>
                      {s.score}
                      {section && ` / ${section.questionCount * section.marksPerQuestion}`}
                    </td>
                    <td>{s.correct}</td>
                    <td>{s.wrong}</td>
                    <td>{s.unattempted}</td>
                    <td>{accuracyOf(s) === null ? '—' : `${accuracyOf(s)}%`}</td>
                    {attempt.comparison && attempt.comparison.students > 1 && (
                      <>
                        <td>{attempt.comparison.sections.find((c) => c.sectionId === s.sectionId)?.averageScore ?? '—'}</td>
                        <td>{attempt.comparison.sections.find((c) => c.sectionId === s.sectionId)?.topScore ?? '—'}</td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className={styles.cta}>
        {/* Practice on a live test's paper reopens only after the live test ends. */}
        {next && <Button href={`/test/instructions/${next.test._id}`}>{`Next in ${next.series.title}: ${next.test.title}`}</Button>}
        {!rankAt && (
          <Button variant={next ? 'secondary' : 'primary'} href={retake}>
            Take it again
          </Button>
        )}
        {(attempt.wrong ?? 0) > 0 && (
          <Button variant="secondary" href="/my-mistakes">
            Revise your mistakes
          </Button>
        )}
        <Button variant="secondary" href="/mock-tests">
          More mock tests
        </Button>
        <ShareScore attempt={attempt} />
      </div>

      {/* A live test's own rank list once it ends (the rank stat above says when); otherwise the test's leaderboard. */}
      {!attempt.rankAt && <Leaderboard testId={test._id} liveTestId={attempt.liveTestId ?? undefined} />}

      <section>
        <h2 className={styles.heading}>Answer review</h2>
        <div className={styles.filters} role="group" aria-label="Show questions">
          {(['all', 'wrong', 'skipped', 'correct'] as const).map((f) => (
            <button key={f} type="button" className={cx(styles.filter, filter === f && styles.filterActive)} onClick={() => setFilter(f)} aria-pressed={filter === f}>
              {f === 'all' ? 'All' : OUTCOME_LABELS[f]} ({counts[f]})
            </button>
          ))}
        </div>
        <ol className={styles.review}>
          {numbered.map(({ q, number }) => (
            <ReviewItem key={q._id} question={q} number={number} />
          ))}
        </ol>
        {!numbered.length && <p className={styles.meta}>No questions here.</p>}
      </section>
    </div>
  );
}

// Score, rank and section breakdown, then every question with the right
// answer and its explanation. An attempt still running goes back to the exam.
export default function ResultView({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const attemptQuery = useAttempt(attemptId);
  const isOpen = attemptQuery.data?.status === 'open';

  useEffect(() => {
    if (isOpen) router.replace(`/test/${attemptId}`);
  }, [attemptId, isOpen, router]);

  return (
    <QueryState queries={[attemptQuery]}>
      {(attempt) =>
        attempt.status === 'submitted' ? (
          <Result attempt={attempt} />
        ) : (
          <div className={styles.loading}>
            <Spinner />
          </div>
        )
      }
    </QueryState>
  );
}
