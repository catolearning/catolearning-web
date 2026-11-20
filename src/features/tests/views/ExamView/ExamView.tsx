'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/api/errors';
import { useAuth } from '@/features/auth';
import NtaFrame from '@/features/tests/components/NtaFrame';
import RichText from '@/features/tests/components/RichText';
import StatusChip from '@/features/tests/components/StatusChip';
import { clearMemory, formatCountdown, paletteStatus, PALETTE_LABELS, readMemory, writeMemory, type PaletteStatus } from '@/features/tests/lib/examState';
import { OPTION_LETTERS } from '@/features/tests/lib/sections';
import { useAttempt, useSaveAttempt, useSubmitAttempt } from '@/features/tests/queries/attempts';
import type { AttemptSave, ImagePosition, OpenAttempt } from '@/features/tests/types';
import QueryState from '@/shared/ui/QueryState';
import Spinner from '@/shared/ui/Spinner';
import { useToast } from '@/shared/ui/Toast';
import { assets } from '@/assets/assets';
import cx from '@/shared/lib/cx';
import styles from './ExamView.module.css';

/** Saved answers reach the server this long after the last change (and at once when the tab is hidden or closed). */
const SAVE_DELAY_MS = 800;
// When the clock runs out for a whole room at once, the submits are spread over
// this long so they don't all reach the server in the same second. The answers
// are saved first, at once, and the server dates the attempt to its deadline.
const TIME_UP_SPREAD_MS = 20_000;
// A save that failed (signal dropped, server restarting) is retried this often until it goes through.
const SAVE_RETRY_MS = 5000;

const pad = (n: number) => String(n).padStart(2, '0');

function Exam({ attempt, receivedAt }: { attempt: OpenAttempt; receivedAt: number }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const saveAttempt = useSaveAttempt();
  const submitAttempt = useSubmitAttempt();
  const { questions, test } = attempt;
  const questionArea = useRef<HTMLDivElement>(null);

  // Saved answers: what the browser remembers wins over the server copy, since it's written first.
  const [memory] = useState(() => readMemory(attempt._id));
  const [save, setSave] = useState<AttemptSave>(() => ({
    answers: { ...attempt.answers, ...memory?.answers },
    marked: memory?.marked ?? attempt.marked,
  }));
  const [current, setCurrent] = useState(() => Math.min(Math.max(memory?.current ?? 0, 0), questions.length - 1));
  const [visited, setVisited] = useState(() => new Set([...(memory?.visited ?? []), questions[current]?._id].filter(Boolean)));
  // As on the NTA screen, a picked option only counts once it's saved (Save & Next / Save & Mark for Review).
  const [draft, setDraft] = useState<number | undefined>(() => save.answers[questions[current]?._id]);
  const [collapsed, setCollapsed] = useState(false);
  const [summary, setSummary] = useState(false);
  const [submitting, setSubmitting] = useState<'manual' | 'timeUp' | null>(null);

  // The countdown follows the server's clock, so a wrong device clock can't stretch the test.
  // Measured from when the exam arrived (receivedAt), not when this screen opened: after a start the two can be seconds apart.
  const [clockOffset] = useState(() => Date.parse(attempt.serverNow) - receivedAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const secondsLeft = Math.max(0, (Date.parse(attempt.deadline) - (now + clockOffset)) / 1000);

  // ---- Saving -------------------------------------------------------------
  const latest = useRef(save);
  const dirty = useRef(false);
  // A save that failed (offline, server busy): said quietly in the candidate band until one goes through.
  const [unsent, setUnsent] = useState(false);
  const closed = useRef(false);

  const goToResult = useCallback(() => {
    clearMemory(attempt._id);
    router.replace(`/test-results/${attempt._id}`);
  }, [attempt._id, router]);

  const flush = useCallback(
    async (keepalive = false) => {
      if (!dirty.current || closed.current) return;
      dirty.current = false;
      try {
        await saveAttempt.mutateAsync({ id: attempt._id, save: latest.current, keepalive });
        setUnsent(false);
      } catch (error) {
        // 409: time ran out or another tab submitted; the result is ready.
        if (error instanceof ApiError && error.status === 409) {
          closed.current = true;
          goToResult();
          return;
        }
        dirty.current = true;
        setUnsent(true);
      }
    },
    [attempt._id, goToResult, saveAttempt],
  );

  useEffect(() => {
    latest.current = save;
    writeMemory(attempt._id, { ...save, visited: [...visited], current });
  }, [attempt._id, current, save, visited]);

  useEffect(() => {
    if (!dirty.current) return;
    const id = setTimeout(() => flush(), SAVE_DELAY_MS);
    return () => clearTimeout(id);
  }, [save, flush]);

  // Retries a failed save on its own, instead of waiting for the student's next answer.
  useEffect(() => {
    const id = setInterval(() => {
      if (dirty.current && !closed.current) flush();
    }, SAVE_RETRY_MS);
    return () => clearInterval(id);
  }, [flush]);

  // Leaving the tab or closing it sends the saved answers at once; keepalive lets that request outlive the page.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };
    const onPageHide = () => flush(true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [flush]);

  // ---- Submitting ---------------------------------------------------------
  const submit = useCallback(
    async (reason: 'manual' | 'timeUp') => {
      if (closed.current) return;
      setSubmitting(reason);
      await flush();
      if (closed.current) return;
      closed.current = true;
      if (reason === 'timeUp') await new Promise((resolve) => setTimeout(resolve, Math.random() * TIME_UP_SPREAD_MS));
      try {
        await submitAttempt.mutateAsync(attempt._id);
        goToResult();
      } catch (error) {
        closed.current = false;
        setSubmitting(null);
        toast.error(error instanceof Error ? error.message : "Couldn't submit. Check your connection and try again");
      }
    },
    [attempt._id, flush, goToResult, submitAttempt, toast],
  );

  useEffect(() => {
    if (secondsLeft <= 0 && !closed.current) submit('timeUp');
  }, [secondsLeft, submit]);

  // ---- Navigation and answering -------------------------------------------
  const question = questions[current];
  const section = test.sections.find((s) => s.id === question.sectionId)!;
  const isLast = current === questions.length - 1;
  const figureAt = (at: ImagePosition) =>
    question.imageUrl &&
    (question.imagePosition ?? 'belowText') === at && (
      <Image
        src={question.imageUrl}
        alt={question.text ? 'Figure for this question' : `Question ${current + 1} with its options`}
        width={950}
        height={350}
        sizes="(min-width: 1024px) 730px, 100vw"
        className={styles.figure}
      />
    );

  // Moving to a question drops an unsaved pick, exactly as the NTA screen does.
  const goTo = (index: number, from: AttemptSave = save) => {
    const next = Math.min(Math.max(index, 0), questions.length - 1);
    // Like NTA, a question counts as visited once you leave it; the first one counts from the start.
    setVisited((set) => new Set(set).add(questions[current]._id));
    setCurrent(next);
    setDraft(from.answers[questions[next]._id]);
    questionArea.current?.scrollTo({ top: 0 });
  };

  const next = (from: AttemptSave) => goTo(isLast ? current : current + 1, from);

  const update = (fn: (prev: AttemptSave) => AttemptSave) => {
    const result = fn(save);
    dirty.current = true;
    setSave(result);
    return result;
  };

  const saveAndNext = () => {
    const id = question._id;
    next(draft === undefined ? save : update((prev) => ({ answers: { ...prev.answers, [id]: draft }, marked: prev.marked.filter((m) => m !== id) })));
  };

  const saveAndMark = () => {
    if (draft === undefined) return toast.warn('Please choose an option to save it and mark it for review.');
    const id = question._id;
    next(update((prev) => ({ answers: { ...prev.answers, [id]: draft }, marked: [...new Set([...prev.marked, id])] })));
  };

  const markAndNext = () => {
    const id = question._id;
    next(update((prev) => ({ ...prev, marked: [...new Set([...prev.marked, id])] })));
  };

  const clear = () => {
    const id = question._id;
    setDraft(undefined);
    if (save.answers[id] !== undefined)
      update((prev) => {
        const answers = { ...prev.answers };
        delete answers[id];
        return { ...prev, answers };
      });
  };

  const statusOf = (id: string) => paletteStatus(id, save, visited);
  const sectionQuestions = questions.map((q, index) => ({ q, index })).filter(({ q }) => q.sectionId === section.id);
  const sectionCount = (status: PaletteStatus) => sectionQuestions.filter(({ q }) => statusOf(q._id) === status).length;
  const multiSection = test.sections.length > 1;

  const band = (
    <div className={styles.band}>
      <div className={styles.candidate}>
        <div className={styles.photo}>
          <Image src={user?.imageUrl || assets.default_avatar} alt="" width={60} height={60} className={styles.photoImg} />
        </div>
        <table className={styles.candidateTable}>
          <tbody>
            <tr>
              <th scope="row">Candidate Name</th>
              <td>
                : <span className={styles.value}>{user?.name || 'Candidate'}</span>
              </td>
            </tr>
            <tr>
              <th scope="row">Exam Name</th>
              <td>
                : <span className={styles.value}>{test.exam || test.title}</span>
              </td>
            </tr>
            <tr>
              <th scope="row">Subject Name</th>
              <td>
                : <span className={styles.value}>{test.title}</span>
              </td>
            </tr>
            <tr>
              <th scope="row">Remaining Time</th>
              <td>
                : <span className={styles.timer} role="timer">{formatCountdown(secondsLeft)}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {unsent && (
        <p className={styles.unsent} role="status">
          Can’t reach the server right now. Your answers are kept on this device and will be sent as soon as the connection is back.
        </p>
      )}
      <select defaultValue="en" className={styles.language} aria-label="Question language">
        <option value="en">English</option>
      </select>
    </div>
  );

  if (summary) {
    const rows = test.sections.map((s) => {
      const own = questions.filter((q) => q.sectionId === s.id);
      const count = (status: PaletteStatus) => own.filter((q) => statusOf(q._id) === status).length;
      return { s, total: own.length, count };
    });
    return (
      <NtaFrame band={band}>
        <div className={styles.summary}>
          <h1 className={styles.summaryTitle}>Exam Summary</h1>
          <div className={styles.summaryScroll}>
            <table className={styles.summaryTable}>
              <thead>
                <tr>
                  {multiSection && <th scope="col">Section Name</th>}
                  <th scope="col">No of Questions</th>
                  <th scope="col">Answered</th>
                  <th scope="col">Not Answered</th>
                  <th scope="col">Marked for Review</th>
                  <th scope="col">Answered &amp; Marked for Review (will be considered for evaluation)</th>
                  <th scope="col">Not Visited</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ s, total, count }) => (
                  <tr key={s.id}>
                    {multiSection && <td>{s.title}</td>}
                    <td>{total}</td>
                    <td>{count('answered')}</td>
                    <td>{count('notAnswered')}</td>
                    <td>{count('marked')}</td>
                    <td>{count('answeredMarked')}</td>
                    <td>{count('notVisited')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.summaryQuestion}>
            Are you sure you want to submit for final marking?
            <br />
            No changes will be allowed after submission.
          </p>
          <div className={styles.summaryActions}>
            <button type="button" className={cx(styles.btn, styles.btnDefault)} onClick={() => submit('manual')} disabled={!!submitting}>
              Yes
            </button>
            <button type="button" className={cx(styles.btn, styles.btnDefault)} onClick={() => setSummary(false)} disabled={!!submitting}>
              No
            </button>
          </div>
        </div>
        {submitting && <Overlay reason={submitting} />}
      </NtaFrame>
    );
  }

  return (
    <NtaFrame band={band}>
      <div className={cx(styles.layout, collapsed && styles.collapsed)}>
        <div className={styles.questionCol}>
          {multiSection && (
            <nav className={styles.sections} aria-label="Sections">
              {test.sections.map((s) => {
                const first = questions.findIndex((q) => q.sectionId === s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={cx(styles.sectionTab, s.id === section.id && styles.sectionTabActive)}
                    onClick={() => goTo(first)}
                    disabled={first < 0}
                    aria-current={s.id === section.id ? 'true' : undefined}
                  >
                    {s.title}
                  </button>
                );
              })}
            </nav>
          )}

          <div ref={questionArea} className={styles.questionArea}>
            <h2 className={styles.questionTitle}>
              Question {current + 1}:
              <button
                type="button"
                className={styles.arrow}
                onClick={() => questionArea.current?.scrollTo({ top: questionArea.current.scrollHeight, behavior: 'smooth' })}
                aria-label="Go to the bottom of the question"
              >
                ↓
              </button>
            </h2>
            <div className={styles.questionContent}>
              {/* The image goes where the admin placed it: above the question, between it and the options, or below them. */}
              {figureAt('aboveText')}
              {question.text && <RichText text={question.text} className={styles.questionText} />}
              {figureAt('belowText')}
              {/* Image questions (like NTA's papers) show their options in the image; only the answer buttons follow. */}
              {question.options.some(Boolean) && (
                <ol className={styles.optionList}>
                  {question.options.map((option, i) => (
                    <li key={i}>
                      <span className={styles.optionNumber}>{OPTION_LETTERS[i]}.</span>
                      <RichText inline text={option} />
                    </li>
                  ))}
                </ol>
              )}
              {figureAt('belowOptions')}
            </div>
            <div className={styles.toTop}>
              <button type="button" className={styles.arrow} onClick={() => questionArea.current?.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Go to the top of the question">
                ↑
              </button>
            </div>
          </div>
          {/* The answer buttons stay put under the question box, so a long passage scrolls without hiding them. */}
          <fieldset className={styles.radios}>
            <legend className="sr-only">Choose your answer</legend>
            {question.options.map((_, i) => (
              <label key={i} className={styles.radio}>
                <input type="radio" name={`q-${question._id}`} checked={draft === i} onChange={() => setDraft(i)} /> {OPTION_LETTERS[i]} )
              </label>
            ))}
          </fieldset>
          <div className={styles.questionFooter} />

          <div className={styles.actions}>
            <button type="button" className={cx(styles.btn, styles.btnSuccess)} onClick={saveAndNext}>
              Save &amp; Next
            </button>
            <button type="button" className={cx(styles.btn, styles.btnDefault)} onClick={clear}>
              Clear
            </button>
            <button type="button" className={cx(styles.btn, styles.btnWarning)} onClick={saveAndMark}>
              Save &amp; Mark for Review
            </button>
            <button type="button" className={cx(styles.btn, styles.btnPrimary)} onClick={markAndNext}>
              Mark for Review &amp; Next
            </button>
          </div>
          <div className={styles.well}>
            <div className={styles.backNext}>
              <button type="button" className={cx(styles.btn, styles.btnDefault)} onClick={() => goTo(current - 1)} disabled={current === 0}>
                &lt;&lt; Back
              </button>
              <button type="button" className={cx(styles.btn, styles.btnDefault)} onClick={() => goTo(current + 1)} disabled={isLast}>
                Next &gt;&gt;
              </button>
            </div>
            <button type="button" className={cx(styles.btn, styles.btnSuccess)} onClick={() => setSummary(true)} disabled={!!submitting}>
              Submit
            </button>
          </div>

          <button
            type="button"
            className={styles.collapse}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Show question palette' : 'Hide question palette'}
            aria-expanded={!collapsed}
          >
            {collapsed ? '‹' : '›'}
          </button>
        </div>

        <aside className={styles.paletteCol} aria-label="Question palette" hidden={collapsed}>
          <div className={styles.legend}>
            <table>
              <tbody>
                <tr>
                  <td>
                    <StatusChip status="notVisited" size="legend">
                      {sectionCount('notVisited')}
                    </StatusChip>
                  </td>
                  <td>{PALETTE_LABELS.notVisited}</td>
                  <td>
                    <StatusChip status="notAnswered" size="legend">
                      {sectionCount('notAnswered')}
                    </StatusChip>
                  </td>
                  <td>{PALETTE_LABELS.notAnswered}</td>
                </tr>
                <tr>
                  <td>
                    <StatusChip status="answered" size="legend">
                      {sectionCount('answered')}
                    </StatusChip>
                  </td>
                  <td>{PALETTE_LABELS.answered}</td>
                  <td>
                    <StatusChip status="marked" size="legend">
                      {sectionCount('marked')}
                    </StatusChip>
                  </td>
                  <td>{PALETTE_LABELS.marked}</td>
                </tr>
                <tr>
                  <td>
                    <StatusChip status="answeredMarked" size="legend">
                      {sectionCount('answeredMarked')}
                    </StatusChip>
                  </td>
                  <td colSpan={3}>{PALETTE_LABELS.answeredMarked}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {multiSection && <p className={styles.paletteSection}>{section.title}</p>}
          <div className={styles.palette}>
            {sectionQuestions.map(({ q, index }) => (
              <StatusChip
                key={q._id}
                status={statusOf(q._id)}
                onClick={() => goTo(index)}
                aria-label={`Question ${index + 1}, ${PALETTE_LABELS[statusOf(q._id)]}`}
                aria-current={index === current ? 'step' : undefined}
              >
                {pad(index + 1)}
              </StatusChip>
            ))}
          </div>
        </aside>
      </div>
      {submitting && <Overlay reason={submitting} />}
    </NtaFrame>
  );
}

function Overlay({ reason }: { reason: 'manual' | 'timeUp' }) {
  return (
    <div className={styles.overlay} role="status">
      <Spinner />
      <p>{reason === 'timeUp' ? 'Time is up. Your saved answers are being submitted…' : 'Submitting your answers…'}</p>
    </div>
  );
}

// The exam screen, laid out like the NTA mock test (nta.ac.in/Quiz): the
// candidate band with the clock, "Question N:" with numbered options and a
// row of answer buttons, the NTA button set, and the question palette with
// its legend. Submit opens the Exam Summary page. A submitted attempt goes
// straight to its result.
export default function ExamView({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const attemptQuery = useAttempt(attemptId);
  const submitted = attemptQuery.data?.status === 'submitted';

  useEffect(() => {
    if (submitted) {
      clearMemory(attemptId);
      router.replace(`/test-results/${attemptId}`);
    }
  }, [attemptId, router, submitted]);

  return (
    <QueryState queries={[attemptQuery]}>
      {(attempt) =>
        attempt.status === 'open' ? (
          <Exam attempt={attempt} receivedAt={attemptQuery.dataUpdatedAt} />
        ) : (
          <div className={styles.loading}>
            <Spinner />
          </div>
        )
      }
    </QueryState>
  );
}
