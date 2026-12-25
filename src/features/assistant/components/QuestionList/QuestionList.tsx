'use client';

import { useState } from 'react';
import type { AssistantQuestion } from '@/features/assistant/types';
import { RichText } from '@/features/tests';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import cx from '@/shared/lib/cx';
import styles from './QuestionList.module.css';

const LETTERS = ['A', 'B', 'C', 'D'];

interface QuestionListProps {
  questions: AssistantQuestion[];
  /** How many questions earlier steps already added, so the numbers follow the paper. */
  offset: number;
}

// The questions a proposal adds, drawn as the exam will draw them, with the marked answer. What needs
// a person's eye (answers Claude worked out, missing figures) can be shown on its own.
export default function QuestionList({ questions, offset }: QuestionListProps) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const workedOut = questions.filter((q) => q.workedOut).length;
  const figures = questions.filter((q) => q.needsFigure).length;
  const numbered = questions.map((q, i) => ({ ...q, number: offset + i + 1 }));
  const shown = onlyFlagged ? numbered.filter((q) => q.workedOut || q.needsFigure) : numbered;
  return (
    <div className={styles.wrap}>
      <div className={styles.summary}>
        <p>
          <strong>{`${questions.length} question${questions.length === 1 ? '' : 's'}`}</strong>
          {workedOut > 0 && `, ${workedOut} with an answer Claude worked out itself`}
          {figures > 0 && `, ${figures} needing a figure you add afterwards in the test editor`}
        </p>
        {workedOut + figures > 0 && (
          <Button size="sm" variant="secondary" onClick={() => setOnlyFlagged(!onlyFlagged)}>
            {onlyFlagged ? 'Show all' : 'Show only those to check'}
          </Button>
        )}
      </div>
      <ol className={styles.list}>
        {shown.map((q) => (
          <li key={q.number} className={styles.question}>
            <div className={styles.head}>
              <span className={styles.number}>{`Question ${q.number}`}</span>
              <span className={styles.section}>{q.section}</span>
              {q.workedOut && <Badge tone="warning">Answer worked out by Claude</Badge>}
              {q.needsFigure && <Badge tone="danger">Needs a figure</Badge>}
            </div>
            <RichText text={q.text} />
            <ul className={styles.options}>
              {q.options.map((option, i) => (
                <li key={i} className={cx(styles.option, i === q.correctIndex && styles.correct)}>
                  <span className={styles.letter}>{LETTERS[i]}</span>
                  <RichText text={option} inline />
                  {i === q.correctIndex && <span className={styles.mark}>Answer</span>}
                </li>
              ))}
            </ul>
            {q.explanation && (
              <div className={styles.explanation}>
                <span className={styles.section}>Explanation</span>
                <RichText text={q.explanation} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
