'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, useSignInModal } from '@/features/auth';
import { useCourse } from '@/features/courses';
import Leaderboard from '@/features/tests/components/Leaderboard';
import { formatTimeTaken } from '@/features/tests/lib/examState';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useNow } from '@/features/tests/lib/live';
import { useLiveTests, useMockTest, useMockTestAccess, useTestSeriesList } from '@/features/tests/queries/mockTests';
import { seriesPrice, seriesWithTest } from '@/features/tests/lib/series';
import type { MockTestSummary, TestSeries } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import { formatDateTime, formatDurationShort, formatPrice } from '@/shared/lib/format';
import styles from './MockTestDetailsView.module.css';

// "Part of <course>" under the description, when an admin linked one.
function LinkedCourse({ courseId, testSlug }: { courseId: string; testSlug: string }) {
  const course = useCourse(courseId).data;
  if (!course || (!course.isPublished && !course.isComingSoon)) return null;
  const params = new URLSearchParams({ utm_source: 'mock-test', utm_medium: 'details', utm_campaign: testSlug });
  return (
    <p className={styles.description}>
      {'From the course '}
      <Link href={`/course/${course.slug}?${params}`} className={styles.courseLink}>
        {course.courseTitle}
      </Link>
    </p>
  );
}

// The series a test is in, each a way to get it (a locked test) or more like it (a free one).
function SeriesLinks({ series }: { series: TestSeries[] }) {
  if (!series.length) return null;
  return (
    <ul className={styles.otherWays}>
      {series.map((s) => (
        <li key={s._id}>
          {`Part of ${s.tests.length} tests in `}
          <Link href={`/mock-tests/series/${s.slug}`} className={styles.courseLink}>
            {s.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function StartPanel({ test }: { test: MockTestSummary }) {
  const router = useRouter();
  const { user, isReady } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const attemptsQuery = useMyAttempts();
  const access = useMockTestAccess();
  const series = seriesWithTest(useTestSeriesList().data ?? [], test);
  // A live run of this test (scheduled or under way) keeps it for the live test until results open.
  const now = useNow(60_000);
  const lives = useLiveTests().data ?? [];
  const live = lives.find((l) => l.test._id === test._id && now < Date.parse(l.endsAt));
  // A paper held live in a live test series is its buyers' (offered when no test series has it).
  const liveOffer = lives.find((l) => l.test._id === test._id && l.series)?.series;
  const mine = (attemptsQuery.data ?? []).filter((a) => a.testId === test._id);
  const open = mine.find((a) => !a.submittedAt);
  const submitted = mine.filter((a) => a.submittedAt);
  const locked = access.isLocked(test._id);
  // A running attempt carries on even without access (e.g. after a refund); the server allows it too.
  const mustBuy = locked && !open && !access.canTake(test._id);
  // The cheapest series with it, offered when the test is locked.
  const offer = [...series].sort((a, b) => seriesPrice(a) - seriesPrice(b))[0];

  // A running attempt goes straight back to the exam; a new one starts with the instructions page, like the real exam.
  const begin = () => {
    if (live) return router.push(`/mock-tests/live/${live._id}`);
    if (mustBuy && offer) return router.push(`/mock-tests/series/${offer.slug}`);
    if (mustBuy && liveOffer) return router.push(`/mock-tests/live-series/${liveOffer.slug}`);
    if (!user) return openSignIn({ reason: 'take this mock test', next: `/test/instructions/${test._id}` });
    router.push(open ? `/test/${open._id}` : `/test/instructions/${test._id}`);
  };

  const label = live ? 'Go to the live test' : mustBuy ? (offer || !liveOffer ? 'View the test series' : 'View the live series') : !user ? 'Sign in to start' : open ? 'Resume test' : submitted.length ? 'Take it again' : 'Start test';
  // The button waits for what the student owns, so it never flips from the series to Start.
  const waiting = !isReady || access.isPending;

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
      {/* The price line keeps its place whatever it says, so nothing shifts. */}
      <p className={styles.price}>
        {!locked ? (
          series.length ? 'Free preview' : 'Free for signed-in students'
        ) : access.owns(test._id) ? (
          'Yours with your test series'
        ) : offer ? (
          <>
            <span>{'In the series for '}</span>
            <strong>{formatPrice(seriesPrice(offer))}</strong>
          </>
        ) : null}
      </p>
      <Button fullWidth size="lg" onClick={begin} disabled={waiting}>
        {label}
      </Button>
      <p className={styles.startNote}>
        {live
          ? `Held live on ${new Date(live.startsAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. Practice opens after its results.`
          : mustBuy
          ? `One payment unlocks all ${offer?.tests.length ?? ''} tests in the series, and the ones added later.`
          : open
            ? 'Your timer kept running while you were away.'
            : submitted.length
              ? 'Retakes are scored, but only your first attempt counts for the leaderboard.'
              : 'The timer starts as soon as you begin and keeps running if you leave.'}
      </p>
      <SeriesLinks series={series} />
    </aside>
  );
}

function History({ testId, totalMarks }: { testId: string; totalMarks: number }) {
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  const submitted = (attemptsQuery.data ?? []).filter((a) => a.testId === testId && a.submittedAt);
  if (!user || !submitted.length) return null;
  return (
    <section>
      <h2 className={styles.heading}>Your attempts</h2>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Score</th>
              <th scope="col">Correct / wrong / skipped</th>
              <th scope="col">Time</th>
              <th scope="col">
                <span className="sr-only">Result</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {submitted.map((a) => (
              <tr key={a._id}>
                <td data-label="Date">{formatDateTime(a.startedAt)}</td>
                <td data-label="Score" className={styles.score}>
                  {a.score}/{totalMarks}
                </td>
                <td data-label="Correct / wrong / skipped">
                  {a.correct} / {a.wrong} / {a.unattempted}
                </td>
                <td data-label="Time">{a.timeTakenSeconds !== null && formatTimeTaken(a.timeTakenSeconds)}</td>
                <td className={styles.rowAction}>
                  <Link href={`/test-results/${a._id}`} className={styles.link}>
                    View result
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// A mock test's landing page: its pattern and instructions, the start or
// resume button, the student's past attempts and the leaderboard.
export default function MockTestDetailsView({ slug }: { slug: string }) {
  const testQuery = useMockTest(slug);
  // The start card names the series a test is in. Loaded with the test (public and cached),
  // so the card has its full height from the first paint.
  const seriesQuery = useTestSeriesList();
  const { user } = useAuth();
  const instructionsFor = (test: MockTestSummary) => test.instructions.split('\n').map((line) => line.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean);

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />
      <QueryState queries={[testQuery, seriesQuery]}>
        {(test) => (
          <>
            <Link href="/mock-tests" className={styles.back}>
              ← All mock tests
            </Link>
            <div className={styles.layout}>
              <div className={styles.main}>
                <h1 className={styles.title}>{test.title}</h1>
                {test.description && <p className={styles.description}>{test.description}</p>}
                {test.courseId && <LinkedCourse courseId={test.courseId} testSlug={test.slug} />}

                <section>
                  <h2 className={styles.heading}>Exam pattern</h2>
                  <div className={styles.scroll}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th scope="col">Section</th>
                          <th scope="col">Questions</th>
                          <th scope="col">Marks each</th>
                          <th scope="col">Wrong answer</th>
                          <th scope="col">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {test.sections.map((s) => (
                          <tr key={s.id}>
                            <td className={styles.rowTitle}>{s.title}</td>
                            <td data-label="Questions">{s.questionCount}</td>
                            <td data-label="Marks each">{s.marksPerQuestion}</td>
                            <td data-label="Wrong answer">{s.negativeMarks ? `−${s.negativeMarks}` : 'No negative marking'}</td>
                            <td data-label="Total">{s.questionCount * s.marksPerQuestion}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section>
                  <h2 className={styles.heading}>Instructions</h2>
                  <ul className={styles.instructions}>
                    {instructionsFor(test).map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                    <li>The clock runs on our server: closing the tab doesn&apos;t pause it, and the test submits itself when time is up.</li>
                    <li>Your answers are saved as you pick them, so you can resume after a reload.</li>
                    <li>Use the question palette to jump around, and mark questions for review. Marked questions that have an answer are still evaluated.</li>
                  </ul>
                </section>

                <History testId={test._id} totalMarks={test.totalMarks} />
                {user && <Leaderboard testId={test._id} />}
              </div>
              <StartPanel test={test} />
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}
