'use client';

import { useState } from 'react';
import { useUndoDelete } from '@/features/bin';
import { newSection } from '@/features/tests/lib/sections';
import { useDeleteSection } from '@/features/tests/queries/mockTests';
import type { MockTestSummary, TestSection } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import { IconPlus, IconTrash } from '@/shared/ui/icons';
import Input from '@/shared/ui/Input';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import styles from './SectionsEditor.module.css';

interface SectionsEditorProps {
  testId: string;
  sections: MockTestSummary['sections'];
  isSaving: boolean;
  onSave: (sections: TestSection[]) => Promise<unknown>;
}

const strip = (list: MockTestSummary['sections']): TestSection[] =>
  list.map(({ id, title, marksPerQuestion, negativeMarks }) => ({ id, title, marksPerQuestion, negativeMarks }));

// Sections and their marking scheme (UGC NET: Paper 1 and Paper 2, 2 marks
// each, no negative marking). Edited as a draft and saved together.
export default function SectionsEditor({ testId, sections, isSaving, onSave }: SectionsEditorProps) {
  const [draft, setDraft] = useState<TestSection[]>(() => strip(sections));
  const counts = new Map(sections.map((s) => [s.id, s.questionCount]));
  const dirty = JSON.stringify(draft) !== JSON.stringify(strip(sections));

  const [removing, setRemoving] = useState<MockTestSummary['sections'][number] | null>(null);
  const toast = useToast();

  // An empty section is just dropped from the draft; one with questions asks what happens to them.
  const remove = (section: TestSection) => {
    if (!counts.get(section.id)) return setDraft((list) => list.filter((s) => s.id !== section.id));
    if (dirty) return toast.warn('Save or discard your section changes first');
    setRemoving(sections.find((s) => s.id === section.id) ?? null);
  };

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
                    onClick={() => remove(section)}
                    title="Remove section"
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
      {removing && (
        <RemoveSectionDialog testId={testId} section={removing} others={sections.filter((s) => s.id !== removing.id)} onClose={() => setRemoving(null)} />
      )}
    </div>
  );
}

interface RemoveSectionDialogProps {
  testId: string;
  section: MockTestSummary['sections'][number];
  others: MockTestSummary['sections'];
  onClose: () => void;
}

// What happens to a removed section's questions: moved to another section,
// or sent to the Bin with the section (restorable as one item for 7 days).
function RemoveSectionDialog({ testId, section, others, onClose }: RemoveSectionDialogProps) {
  const [mode, setMode] = useState<'move' | 'delete'>(others.length ? 'move' : 'delete');
  const [target, setTarget] = useState(others[0]?.id ?? '');
  const deleteSection = useDeleteSection();
  const undoDelete = useUndoDelete();
  const toast = useToast();
  const n = section.questionCount;

  const confirm = () =>
    deleteSection.mutate(
      { testId, sectionId: section.id, moveTo: mode === 'move' ? target : undefined },
      {
        onSuccess: (result) => {
          onClose();
          if ('moved' in result) toast.success(`Moved ${result.moved} question${result.moved === 1 ? '' : 's'} to ${result.to} and removed "${section.title}"`);
          else undoDelete(result, 'Section deleted');
        },
        onError: (error) => toast.error(error.message),
      },
    );

  return (
    <Modal onClose={onClose} className={styles.dialog}>
      <ModalHeader title={`Remove "${section.title}"?`} onClose={onClose} />
      <div className={styles.dialogBody}>
        <p>
          It has {n} question{n === 1 ? '' : 's'}. What should happen to {n === 1 ? 'it' : 'them'}?
        </p>
        <label className={styles.choice}>
          <input type="radio" name="remove-mode" checked={mode === 'move'} onChange={() => setMode('move')} disabled={!others.length} />
          <span>
            Move {n === 1 ? 'it' : 'them'} to{' '}
            <select value={target} onChange={(e) => setTarget(e.target.value)} disabled={!others.length || mode !== 'move'} className={styles.dialogSelect} aria-label="Section to move the questions to">
              {others.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            {!others.length && <span className={styles.hint}> (add another section first)</span>}
            <span className={styles.hint}>They go to the end of that section and take its marking.</span>
          </span>
        </label>
        <label className={styles.choice}>
          <input type="radio" name="remove-mode" checked={mode === 'delete'} onChange={() => setMode('delete')} />
          <span>
            Delete {n === 1 ? 'it' : 'them'} with the section
            <span className={styles.hint}>The section and its questions go to the Bin together; you can restore them for 7 days.</span>
          </span>
        </label>
      </div>
      <div className={styles.dialogActions}>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={mode === 'delete' ? 'danger' : 'primary'} onClick={confirm} disabled={deleteSection.isPending || (mode === 'move' && !target)}>
          {mode === 'move' ? 'Move questions & remove section' : 'Delete section'}
        </Button>
      </div>
    </Modal>
  );
}
