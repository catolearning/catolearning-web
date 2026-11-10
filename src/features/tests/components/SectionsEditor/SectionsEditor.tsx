'use client';

import { useState } from 'react';
import { newSection } from '@/features/tests/lib/sections';
import type { MockTestSummary, TestSection } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import { IconPlus, IconTrash } from '@/shared/ui/icons';
import Input from '@/shared/ui/Input';
import styles from './SectionsEditor.module.css';

interface SectionsEditorProps {
  sections: MockTestSummary['sections'];
  isSaving: boolean;
  onSave: (sections: TestSection[]) => Promise<unknown>;
}

const strip = (list: MockTestSummary['sections']): TestSection[] =>
  list.map(({ id, title, marksPerQuestion, negativeMarks }) => ({ id, title, marksPerQuestion, negativeMarks }));

// Sections and their marking scheme (UGC NET: Paper 1 and Paper 2, 2 marks
// each, no negative marking). Edited as a draft and saved together.
export default function SectionsEditor({ sections, isSaving, onSave }: SectionsEditorProps) {
  const [draft, setDraft] = useState<TestSection[]>(() => strip(sections));
  const counts = new Map(sections.map((s) => [s.id, s.questionCount]));
  const dirty = JSON.stringify(draft) !== JSON.stringify(strip(sections));

  const update = (id: string, patch: Partial<TestSection>) => setDraft((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Section</th>
            <th scope="col">Marks per question</th>
            <th scope="col">Negative marks</th>
            <th scope="col">Questions</th>
            <th scope="col">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {draft.map((section) => {
            const count = counts.get(section.id) ?? 0;
            return (
              <tr key={section.id}>
                <td>
                  <Input aria-label="Section title" value={section.title} onChange={(e) => update(section.id, { title: e.target.value })} size="sm" />
                </td>
                <td>
                  <Input
                    aria-label="Marks per question"
                    type="number"
                    min={0.25}
                    step={0.25}
                    value={section.marksPerQuestion}
                    onChange={(e) => update(section.id, { marksPerQuestion: Number(e.target.value) })}
                    size="sm"
                    className={styles.number}
                  />
                </td>
                <td>
                  <Input
                    aria-label="Negative marks per wrong answer"
                    type="number"
                    min={0}
                    step={0.25}
                    value={section.negativeMarks}
                    onChange={(e) => update(section.id, { negativeMarks: Number(e.target.value) })}
                    size="sm"
                    className={styles.number}
                  />
                </td>
                <td className={styles.count}>{count}</td>
                <td>
                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => setDraft((list) => list.filter((s) => s.id !== section.id))}
                    disabled={count > 0}
                    title={count ? 'Move or delete its questions first' : 'Remove section'}
                    aria-label={`Remove ${section.title || 'section'}`}
                  >
                    <IconTrash />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={styles.actions}>
        <Button variant="dashed" size="sm" onClick={() => setDraft((list) => [...list, newSection(`Paper ${list.length + 1}`)])}>
          <IconPlus /> Add section
        </Button>
        {dirty && (
          <>
            <Button variant="ghost" size="sm" onClick={() => setDraft(strip(sections))}>
              Discard
            </Button>
            <Button size="sm" onClick={() => onSave(draft)} disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save sections'}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
