'use client';

import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth, useSignInModal } from '@/features/auth';
import NtaFrame from '@/features/tests/components/NtaFrame';
import StatusChip from '@/features/tests/components/StatusChip';
import { PALETTE_MEANINGS, STATUS_ORDER } from '@/features/tests/lib/examState';
import { useMyAttempts, useStartAttempt } from '@/features/tests/queries/attempts';
import { useLiveTest, useMockTest, useMockTestAccess } from '@/features/tests/queries/mockTests';
import { useNow } from '@/features/tests/lib/live';
import { ApiError } from '@/api/errors';
import type { LiveTest, MockTestSummary } from '@/features/tests/types';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './ExamInstructionsView.module.css';

const Arrow = ({ up = false }: { up?: boolean }) => (
  <span className={styles.arrow} aria-hidden="true">
    {up ? '↑' : '↓'}
  </span>
);

type InstructionsTest = Pick<MockTestSummary, '_id' | 'slug' | 'title' | 'instructions' | 'sections' | 'durationMinutes'>;

function Instructions({ test, live, retakeOf }: { test: InstructionsTest; live?: LiveTest; retakeOf?: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const attemptsQuery = useMyAttempts();
  const start = useStartAttempt();
  const access = useMockTestAccess();
  const [agreed, setAgreed] = useState(false);
  const [mustAgree, setMustAgree] = useState(false);
  const running = attemptsQuery.data?.find((a) => a.testId === test._id && !a.submittedAt);
  const now = useNow(30_000);
  const ownLines = test.instructions.split('\n').map((l) => l.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean);
  const multiSection = test.sections.length > 1;
  // Known before reading a page of instructions: a test in a series the student doesn't have.
  const locked = Boolean(user) && !live && !running && access.isSuccess && !access.canTake(test._id);
  const seriesPage = retakeOf ? `/mock-tests/live/${retakeOf}` : `/mock-tests/${test.slug}`;
  const needAgreement = () => {
    setMustAgree(true);
    document.getElementById('declaration')?.focus();
  };

  const proceed = async () => {
    if (!user) return openSignIn({ reason: 'start this test' });
    if (running) return router.replace(`/test/${running._id}`);
    // A live test: the server checks its window and who may join, and sets the shared deadline.
    if (live) {
      if (!agreed) return needAgreement();
      try {
        const attempt = await start.mutateAsync({ testId: test._id, liveTestId: live._id });
        router.replace(`/test/${attempt._id}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Couldn't join the live test");
        if (error instanceof ApiError && (error.status === 409 || error.status === 402)) router.replace(`/mock-tests/live/${live._id}`);
      }
      return;
    }
    // A test in a series the student doesn't have: to its page, which offers the series.
    const toBuy = () => {
      toast.info('This test is part of a series. Get the series to take it.');
      router.replace(seriesPage);
    };
    if (locked) return router.push(seriesPage);
    if (!agreed) return needAgreement();
    try {
      const attempt = await start.mutateAsync(test._id);
      router.replace(`/test/${attempt._id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 402) return toBuy();
      toast.error(error instanceof Error ? error.message : "Couldn't start the test");
    }
  };

  const band = (
    <div className={styles.band}>
      <h1 className={styles.bandTitle}>General Instructions</h1>
      <label className={styles.language}>
        <span>Choose Your Default Language</span>
        <select defaultValue="en" className={styles.select}>
          <option value="en">English</option>
        </select>
      </label>
    </div>
  );

  return (
    <NtaFrame band={band}>
      <div className={styles.body}>
        {locked && (
          <p className={styles.locked} role="status">
            {'This test is part of a series you don’t have yet. '}
            <Link href={seriesPage}>See the series to get it</Link>, then come back to take the test.
          </p>
        )}
        <p className={styles.lead}>Please read the instructions carefully</p>

        <h2 className={styles.heading}>General Instructions:</h2>
        <ol className={styles.list}>
          <li>
            Total duration of {test.title} is {test.durationMinutes} min.
          </li>
          {live && (
            <li>
              {`This is a live test: it ends for everyone at ${new Date(live.endsAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}, so if you start now you have about ${Math.max(0, Math.floor((Date.parse(live.endsAt) - now) / 60_000))} min. Your score and answers show when you submit; your rank opens when it ends.`}
            </li>
          )}
          <li>
            The clock will be set at the server. The countdown timer in the top right corner of screen will display the remaining time available for you to
            complete the examination. When the timer reaches zero, the examination will end by itself. You will not be required to end or submit your
            examination.
          </li>
          <li>
            The Questions Palette displayed on the right side of screen will show the status of each question using one of the following symbols:
            <ol className={styles.symbols}>
              {STATUS_ORDER.map((status) => (
                <li key={status}>
                  <StatusChip status={status} size="icon" />
                  {PALETTE_MEANINGS[status]}
                </li>
              ))}
            </ol>
          </li>
          <li>
            You can click on the &quot;&gt;&quot; arrow which appears to the left of question palette to collapse the question palette thereby maximizing the
            question window. To view the question palette again, you can click on &quot;&lt;&quot; which appears on the right side of question window.
          </li>
          <li>
            You can click on <Arrow /> to navigate to the bottom and <Arrow up /> to navigate to top of the question area, without scrolling.
          </li>
        </ol>

        <h2 className={styles.heading}>Navigating to a Question:</h2>
        <ol className={styles.list} start={6}>
          <li>
            To answer a question, do the following:
            <ol type="a" className={styles.subList}>
              <li>
                Click on the question number in the Question Palette at the right of your screen to go to that numbered question directly. Note that using
                this option does NOT save your answer to the current question.
              </li>
              <li>
                Click on <b>Save &amp; Next</b> to save your answer for the current question and then go to the next question.
              </li>
              <li>
                Click on <b>Mark for Review &amp; Next</b> to mark the current question for review and then go to the next question. An answer that
                isn&apos;t saved is not kept.
              </li>
            </ol>
          </li>
        </ol>

        <h2 className={styles.heading}>Answering a Question:</h2>
        <ol className={styles.list} start={7}>
          <li>
            Procedure for answering a multiple choice type question:
            <ol type="a" className={styles.subList}>
              <li>To select your answer, click on the button of one of the options.</li>
              <li>
                To deselect your chosen answer, click on the <b>Clear</b> button.
              </li>
              <li>To change your chosen answer, click on the button of another option.</li>
              <li>To save your answer, you MUST click on the Save &amp; Next button.</li>
              <li>To mark the question for review, click on the Mark for Review &amp; Next button.</li>
            </ol>
          </li>
          <li>
            To change your answer to a question that has already been answered, first select that question for answering and then follow the procedure for
            answering that type of question.
          </li>
        </ol>

        {multiSection && (
          <>
            <h2 className={styles.heading}>Navigating through sections:</h2>
            <ol className={styles.list} start={9}>
              <li>
                Sections in this question paper are displayed on the top bar of the screen. Questions in a section can be viewed by clicking on the section
                name. The section you are currently viewing is highlighted.
              </li>
              <li>After clicking the Save &amp; Next button on the last question for a section, you will automatically be taken to the first question of the next section.</li>
              <li>You can shuffle between sections and questions any time during the examination as per your convenience only during the time stipulated.</li>
              <li>Candidate can view the corresponding section summary as part of the legend that appears in every section above the question palette.</li>
            </ol>
          </>
        )}

        <h2 className={styles.heading}>About this test:</h2>
        <ol className={styles.list}>
          {test.sections.map((s) => (
            <li key={s.id}>
              {`${s.title}: ${s.questionCount} questions, ${s.marksPerQuestion} marks each, ${s.negativeMarks ? `−${s.negativeMarks} for each wrong answer` : 'no negative marking'}.`}
            </li>
          ))}
          {ownLines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>

        <p className={styles.note}>Please note all questions will appear in English.</p>

        <label className={styles.declaration}>
          <input
            id="declaration"
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              if (e.target.checked) setMustAgree(false);
            }}
            aria-invalid={mustAgree}
            aria-describedby={mustAgree ? 'declaration-error' : undefined}
          />
          <span>
            I have read and understood the instructions. I understand that the timer starts when I proceed and keeps running even if I close this page, and
            that only saved answers are evaluated.
          </span>
        </label>
        {mustAgree && (
          <p id="declaration-error" className={styles.declarationError} role="alert">
            Please tick the box above to accept the declaration before you proceed.
          </p>
        )}

        <div className={styles.proceedRow}>
          <button type="button" className={styles.proceed} onClick={proceed} disabled={start.isPending}>
            {start.isPending ? 'Starting…' : running ? 'Resume' : !user ? 'Sign in to proceed' : locked ? 'See the series' : 'Proceed'}
          </button>
        </div>
      </div>
    </NtaFrame>
  );
}

// The page before the exam, copied from the NTA mock test: general
// instructions, the palette symbols, and the declaration to tick before
// the clock starts.
// With `liveTestId`, the instructions for joining that live mock test (its test may not be public).
export default function ExamInstructionsView({ testId, liveTestId }: { testId: string; liveTestId?: string }) {
  return liveTestId ? <LiveInstructions liveTestId={liveTestId} /> : <TestInstructions testId={testId} />;
}

function TestInstructions({ testId }: { testId: string }) {
  const testQuery = useMockTest(testId);
  return <QueryState queries={[testQuery]}>{(test) => <Instructions test={test} />}</QueryState>;
}

// After the live test has ended, the same link retakes its paper as practice (for its live series'
// buyers; the server checks), so the test needn't be public.
function LiveInstructions({ liveTestId }: { liveTestId: string }) {
  const liveQuery = useLiveTest(liveTestId);
  const now = useNow(30_000);
  return (
    <QueryState queries={[liveQuery]}>
      {(live) => (live ? now < Date.parse(live.endsAt) ? <Instructions test={live.test} live={live} /> : <Instructions test={live.test} retakeOf={live._id} /> : notFound())}
    </QueryState>
  );
}
