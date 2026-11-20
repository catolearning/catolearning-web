'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { RequireRole } from '@/features/auth';
import RichText from '@/features/tests/components/RichText';
import { OPTION_LETTERS } from '@/features/tests/lib/sections';
import { useMyMistakes } from '@/features/tests/queries/attempts';
import type { ImagePosition, Mistake } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import styles from './MyMistakesView.module.css';

/** Questions shown at first; "Show more" adds this many. */
const PAGE = 20;

// One question to try again: pick an answer and it shows at once whether it was right, with the
// right answer and the explanation. Picks are kept on this page only; the list changes when the
// question is answered right in a later test.
function MistakeCard({ mistake, number, onAnswer }: { mistake: Mistake; number: number; onAnswer: (right: boolean) => void }) {
  const { question } = mistake;
  const [picked, setPicked] = useState<number | null>(null);
  const done = picked !== null;
  const pick = (i: number) => {
    if (done) return;
    setPicked(i);
    onAnswer(i === question.correctIndex);
  };
  // Revealing isn't a try, so it doesn't count against the score on this page.
  const revealed = picked === -1;

  // The image where the admin placed it: above the question, between it and the options, or below them.
  const figureAt = (at: ImagePosition) =>
    question.imageUrl &&
    (question.imagePosition ?? 'belowText') === at && (
      <Image src={question.imageUrl} alt={question.text ? 'Figure for this question' : 'The question with its options'} width={950} height={350} sizes="(min-width: 1024px) 760px, 100vw" className={styles.figure} />
    );

  return (
    <li className={styles.card}>
      <p className={styles.where}>
        <span className={styles.number}>{number}</span>
        <Link href={`/mock-tests/${mistake.test.slug}`} className={styles.testLink}>
          {mistake.test.title}
        </Link>
        {mistake.sectionTitle && <span>{` · ${mistake.sectionTitle}`}</span>}
        <span>{` · wrong on ${formatDate(mistake.answeredAt)}`}</span>
      </p>
      {figureAt('aboveText')}
      {question.text && <RichText text={question.text} className={styles.question} />}
      {figureAt('belowText')}
      <ul className={styles.options} aria-label="Options">
        {question.options.map((option, i) => {
          const isRight = i === question.correctIndex;
          return (
            <li key={i}>
              <button
                type="button"
                className={cx(styles.option, done && isRight && styles.right, done && picked === i && !isRight && styles.wrong)}
                onClick={() => pick(i)}
                disabled={done}
                aria-pressed={picked === i}
              >
                <span className={styles.letter}>{OPTION_LETTERS[i]}.</span>
                <RichText inline text={option || `Option ${OPTION_LETTERS[i]}`} />
                {done && isRight && <span className={styles.tag}>Right answer</span>}
                {done && picked === i && !isRight && <span className={styles.tag}>Your pick</span>}
                {!done && question.chosenIndex === i && <span className={styles.tagMuted}>Your earlier answer</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {figureAt('belowOptions')}
      {done ? (
        <div className={styles.after}>
          {revealed ? (
            <p className={styles.verdictRight}>The right answer is marked.</p>
          ) : (
            <p className={picked === question.correctIndex ? styles.verdictRight : styles.verdictWrong}>
              {picked === question.correctIndex ? 'Right this time.' : 'Not yet. The right answer is marked.'}
            </p>
          )}
          {question.explanation && <RichText text={question.explanation} className={styles.explanation} />}
        </div>
      ) : (
        <button type="button" className={styles.reveal} onClick={() => setPicked(-1)}>
          Show the answer
        </button>
      )}
    </li>
  );
}

function Mistakes({ mistakes }: { mistakes: Mistake[] }) {
  const [testId, setTestId] = useState('');
  const [section, setSection] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [score, setScore] = useState({ tried: 0, right: 0 });
  const tests = [...new Map(mistakes.map((m) => [m.test._id, m.test])).values()];
  const sections = [...new Set(mistakes.filter((m) => !testId || m.test._id === testId).map((m) => m.sectionTitle).filter(Boolean))];
  const filtered = mistakes.filter((m) => (!testId || m.test._id === testId) && (!section || m.sectionTitle === section));

  if (!mistakes.length) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>No mistakes to revise</p>
        <p className={styles.lead}>Questions you answer wrong in a mock test show up here, so you can try them again. Questions you skipped don&apos;t count.</p>
        <Link href="/mock-tests" className={styles.button}>
          Take a mock test
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className={styles.lead}>
        {`${mistakes.length} question${mistakes.length === 1 ? '' : 's'} you last answered wrong. Pick an answer to try again; the right one and its explanation show straight away.`}
      </p>
      <div className={styles.toolbar}>
        <label className={styles.filter}>
          <span className="sr-only">Test</span>
          <select
            value={testId}
            onChange={(e) => {
              setTestId(e.target.value);
              setSection('');
              setShown(PAGE);
            }}
          >
            <option value="">All tests</option>
            {tests.map((t) => (
              <option key={t._id} value={t._id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        {sections.length > 1 && (
          <label className={styles.filter}>
            <span className="sr-only">Section</span>
            <select
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setShown(PAGE);
              }}
            >
              <option value="">All sections</option>
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
        {score.tried > 0 && (
          <p className={styles.score} role="status">
            {`${score.right} of ${score.tried} right this time`}
          </p>
        )}
      </div>
      <ol className={styles.list}>
        {filtered.slice(0, shown).map((m, i) => (
          <MistakeCard
            key={`${m.test._id}:${m.question._id}`}
            mistake={m}
            number={i + 1}
            onAnswer={(right) => setScore((s) => ({ tried: s.tried + 1, right: s.right + (right ? 1 : 0) }))}
          />
        ))}
      </ol>
      {filtered.length > shown && (
        <button type="button" className={styles.more} onClick={() => setShown((n) => n + PAGE)}>
          {`Show more (${filtered.length - shown} left)`}
        </button>
      )}
    </>
  );
}

// "My mistakes": every question the student last answered wrong in a mock test, to try again.
export default function MyMistakesView() {
  const query = useMyMistakes();
  return (
    <RequireRole role="student">
      <div className={styles.page}>
        <h1 className={styles.title}>My mistakes</h1>
        <QueryState queries={[query]}>{(mistakes) => <Mistakes mistakes={mistakes} />}</QueryState>
      </div>
    </RequireRole>
  );
}
