'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth, useSignInModal } from '@/features/auth';
import { useCourse } from '@/features/courses';
import Leaderboard from '@/features/tests/components/Leaderboard';
import { formatTimeTaken } from '@/features/tests/lib/examState';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useLeaderboard, useMockTest } from '@/features/tests/queries/mockTests';
import type { AttemptSummary, MockTestSummary } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { IconArrowRight, IconCheck, IconClock, IconTests } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { formatDateTime, formatDurationShort } from '@/shared/lib/format';
import styles from './MockTestDetailsView.module.css';

// How the exam screen behaves, the same for every test, grouped so it's quick to scan.
const HOW_IT_WORKS = [
  {
    Icon: IconClock,
    title: 'Timing',
    text: 'The clock runs on our server: closing the tab doesn’t pause it, and the test submits itself when time is up.',
  },
  {
    Icon: IconCheck,
    title: 'Saving answers',
    text: 'Your answers are saved as you pick them, so you can carry on after a reload.',
  },
  {
    Icon: IconTests,
    title: 'Moving around',
    text: 'Jump to any question from the palette, and mark questions for review. Marked questions with an answer still count.',
  },
];

// "From the course <course>" under the description, when an admin linked one.
function LinkedCourse({ courseId, testSlug }: { courseId: string; testSlug: string }) {
  const course = useCourse(courseId).data;
  if (!course || (!course.isPublished && !course.isComingSoon)) return null;
  const params = new URLSearchParams({ utm_source: 'mock-test', utm_medium: 'details', utm_campaign: testSlug });
  return (
    <p className={styles.fromCourse}>
      {'From the course '}
      <Link href={`/course/${course.slug}?${params}`} className={styles.courseLink}>
        {course.courseTitle}
      </Link>
    </p>
  );
}

/** What the student can do with this test right now, and where it takes them. */
function useStart(test: MockTestSummary) {
  const router = useRouter();
  const { user, isReady } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const mine = (useMyAttempts().data ?? []).filter((a) => a.testId === test._id);
  const open = mine.find((a) => !a.submittedAt);
  const submitted = mine.filter((a) => a.submittedAt);
  // A running attempt goes straight back to the exam; a new one starts with the instructions page, like the real exam.
  const begin = () => {
    if (!user) return openSignIn();
    router.push(open ? `/test/${open._id}` : `/test/instructions/${test._id}`);
  };
  const label = !user ? 'Sign in to start' : open ? 'Resume test' : submitted.length ? 'Retake test' : 'Start test';
  return { begin, label, isReady, open, submitted, signedIn: Boolean(user) };
}

function StartPanel({ test, buttonRef }: { test: MockTestSummary; buttonRef: React.RefObject<HTMLButtonElement | null> }) {
  const { begin, label, isReady, open, submitted, signedIn } = useStart(test);
  // Rank only matters to someone who's finished it.
  const board = useLeaderboard(signedIn && submitted.length ? test._id : undefined).data;
  const best = submitted.length ? Math.max(...submitted.map((a) => a.score ?? 0)) : null;

  return (
    <aside className={styles.startCard}>
      <dl className={styles.stats}>
        <div>
          <dt>Questions</dt>
          <dd>{test.questionCount}</dd>
        </div>
        <div>
          <dt>Marks</dt>
          <dd>{test.totalMarks}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatDurationShort(test.durationMinutes)}</dd>
        </div>
      </dl>

      <button ref={buttonRef} type="button" className={styles.start} onClick={begin} disabled={!isReady}>
        {label}
        <IconArrowRight className={styles.startArrow} />
      </button>
      {/* Under the button, in a space of fixed height: a student who's taken it sees where they stand
          (best score and rank), everyone else a note on the timer. It's known only once the session and
          attempts load, so it never changes the card's height. */}
      <div className={styles.startNote}>
        {open ? (
          'Your timer kept running while you were away.'
        ) : best !== null ? (
          <p className={styles.standing}>
            <IconCheck className={styles.standingIcon} />
            <span>
              Best <strong>{best}/{test.totalMarks}</strong>
              {board?.me && (
                <>
                  {' · '}Rank <strong>#{board.me.rank}</strong> of {board.rankedCount}
                </>
              )}
            </span>
          </p>
        ) : (
          'The timer starts as soon as you begin and keeps running if you leave.'
        )}
      </div>
    </aside>
  );
}

// Phones and tablets: the main button pinned to the bottom (above the tab bar) once the start card's own
// button has scrolled away, so starting is always one tap. Like the course page's BuyBar.
function StartBar({ test, visible }: { test: MockTestSummary; visible: boolean }) {
  const { begin, label, isReady } = useStart(test);
  // Tells the site's WhatsApp button to move up out of the bar's way.
  useEffect(() => {
    if (!visible) return;
    document.documentElement.dataset.buyBar = '';
    return () => {
      delete document.documentElement.dataset.buyBar;
    };
  }, [visible]);
  return (
    <div className={cx(styles.bar, visible && styles.barVisible)} aria-hidden={!visible} inert={!visible}>
      <span className={styles.barInfo}>
        <strong>{test.questionCount} questions</strong> · {formatDurationShort(test.durationMinutes)}
      </span>
      <button type="button" className={styles.barButton} onClick={begin} disabled={!isReady}>
        {label}
      </button>
    </div>
  );
}

/** The student's own attempts as small cards: score, breakdown, time and a link to the result. */
function History({ testId, totalMarks }: { testId: string; totalMarks: number }) {
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  const submitted: AttemptSummary[] = (attemptsQuery.data ?? []).filter((a) => a.testId === testId && a.submittedAt);
  if (!user || !submitted.length) return null;
  return (
    <section>
      <h2 className={styles.heading}>Your attempts</h2>
      <ul className={styles.attempts}>
        {submitted.map((a) => (
          <li key={a._id} className={styles.attempt}>
            <div>
              <p className={styles.attemptScore}>
                {a.score}
                <span>/{totalMarks}</span>
              </p>
              <p className={styles.attemptMeta}>
                {formatDateTime(a.startedAt)}
                {a.timeTakenSeconds !== null && ` · ${formatTimeTaken(a.timeTakenSeconds)}`}
              </p>
              <p className={styles.attemptMeta}>
                {a.correct} correct · {a.wrong} wrong · {a.unattempted} skipped
              </p>
            </div>
            <Link href={`/test-results/${a._id}`} className={styles.attemptLink}>
              View result
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// A mock test's page, in the course list's look: the name and what it is, a start card (beside the
// content on wide screens, under the name on phones, with a bar that stays in reach) showing the
// student's best and rank, the exam pattern, how the exam works, then the leaderboard and their attempts.
export default function MockTestDetailsView({ slug }: { slug: string }) {
  const testQuery = useMockTest(slug);
  const { user } = useAuth();
  const startButton = useRef<HTMLButtonElement | null>(null);
  const [startOutOfView, setStartOutOfView] = useState(false);
  const instructionsFor = (test: MockTestSummary) =>
    test.instructions
      .split('\n')
      .map((line) => line.replace(/^\s*[-•*\d.)]+\s*/, '').trim())
      .filter(Boolean);

  // The bar shows once the start card's button has scrolled up out of view.
  const loaded = Boolean(testQuery.data);
  useEffect(() => {
    const el = startButton.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setStartOutOfView(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, [loaded]);

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />
      <QueryState queries={[testQuery]}>
        {(test) => (
          <>
            <div className={styles.layout}>
              <header className={styles.header}>
                <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
                  <Link href="/">Home</Link>
                  <span aria-hidden="true">›</span>
                  <Link href="/mock-tests">Mock tests</Link>
                  <span aria-hidden="true">›</span>
                  <span aria-current="page" className={styles.crumbCurrent}>
                    {test.title}
                  </span>
                </nav>
                <h1 className={styles.title}>{test.title}</h1>
                {test.description && <p className={styles.lead}>{test.description}</p>}
                {test.courseId && <LinkedCourse courseId={test.courseId} testSlug={test.slug} />}
              </header>

              <StartPanel test={test} buttonRef={startButton} />

              <div className={styles.body}>
                <section>
                  <h2 className={styles.heading}>Exam pattern</h2>
                  <ul className={styles.pattern}>
                    {test.sections.map((s) => (
                      <li key={s.id} className={styles.sectionCard}>
                        <p className={styles.sectionTitle}>{s.title}</p>
                        <p className={styles.sectionMath}>
                          {s.questionCount} questions × {s.marksPerQuestion} marks = <strong>{s.questionCount * s.marksPerQuestion}</strong>
                        </p>
                        <p className={styles.sectionNeg}>{s.negativeMarks ? `−${s.negativeMarks} for each wrong answer` : 'No negative marking'}</p>
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <h2 className={styles.heading}>How the exam works</h2>
                  <ul className={styles.how}>
                    {HOW_IT_WORKS.map(({ Icon, title, text }) => (
                      <li key={title} className={styles.howItem}>
                        <span className={styles.howIcon} aria-hidden="true">
                          <Icon />
                        </span>
                        <span>
                          <strong className={styles.howTitle}>{title}</strong>
                          <span className={styles.howText}>{text}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  {instructionsFor(test).length > 0 && (
                    <>
                      <h3 className={styles.subheading}>About this test</h3>
                      <ul className={styles.instructions}>
                        {instructionsFor(test).map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>

                {/* Last: they load after the page, so here they can't push anything down. */}
                {user && <Leaderboard testId={test._id} />}
                <History testId={test._id} totalMarks={test.totalMarks} />
              </div>
            </div>
            <StartBar test={test} visible={startOutOfView} />
          </>
        )}
      </QueryState>
    </div>
  );
}
