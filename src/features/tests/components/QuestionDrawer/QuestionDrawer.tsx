'use client';

import { useState, type FormEvent } from 'react';
import { useImageUpload } from '@/features/media';
import RichText, { hasMarkup } from '@/features/tests/components/RichText';
import TableEditor from '@/features/tests/components/TableEditor';
import { blankTable, findTables, replaceTable, type FoundTable } from '@/features/tests/lib/markdownTable';
import { OPTION_LETTERS } from '@/features/tests/lib/sections';
import type { AdminQuestion, ImagePosition, QuestionInput, TestSection } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import Drawer, { DrawerBody, DrawerFooter, DrawerHeader, DrawerTitle } from '@/shared/ui/Drawer';
import FormField from '@/shared/ui/FormField';
import ImageField from '@/shared/ui/ImageField';
import Select from '@/shared/ui/Select';
import Textarea from '@/shared/ui/Textarea';
import cx from '@/shared/lib/cx';
import styles from './QuestionDrawer.module.css';

interface QuestionDrawerProps {
  sections: TestSection[];
  /** Null for a new question. */
  question: AdminQuestion | null;
  defaultSectionId: string;
  isSaving: boolean;
  onSave: (input: QuestionInput) => Promise<unknown>;
  onClose: () => void;
}

// How students will see text with a table or maths in it.
function Preview({ text }: { text: string }) {
  if (!hasMarkup(text)) return null;
  return (
    <div className={styles.preview} aria-label="Preview">
      <span className={styles.previewLabel}>Preview</span>
      <RichText text={text} />
    </div>
  );
}

const IMAGE_PLACES: { value: ImagePosition; label: string }[] = [
  { value: 'aboveText', label: 'Above the question' },
  { value: 'belowText', label: 'Between the question and options' },
  { value: 'belowOptions', label: 'Below the options' },
];

// A tiny picture of the layout: lines for the question, a box for the image, dots for the options.
function PlaceSketch({ at }: { at: ImagePosition }) {
  const image = <span className={styles.sketchImage} />;
  return (
    <span className={styles.sketch} aria-hidden="true">
      {at === 'aboveText' && image}
      <span className={styles.sketchText} />
      {at === 'belowText' && image}
      <span className={styles.sketchOptions} />
      {at === 'belowOptions' && image}
    </span>
  );
}

// Buttons under a text box: edit each table in it in a grid, or add one.
function TableTools({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const [editing, setEditing] = useState<FoundTable | 'new' | null>(null);
  const tables = findTables(text);
  return (
    <div className={styles.tableTools}>
      {tables.map((t, i) => (
        <Button key={t.start} size="sm" variant="secondary" onClick={() => setEditing(t)}>
          {tables.length > 1 ? `Edit table ${i + 1}` : 'Edit table'}
        </Button>
      ))}
      <Button size="sm" variant="ghost" onClick={() => setEditing('new')}>
        + Add table
      </Button>
      {editing && (
        <TableEditor
          rows={editing === 'new' ? blankTable() : editing.rows}
          isNew={editing === 'new'}
          onSave={(rows) => {
            onChange(replaceTable(text, editing === 'new' ? null : editing, rows));
            setEditing(null);
          }}
          onRemove={() => {
            if (editing !== 'new') onChange(replaceTable(text, editing, null));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

// One MCQ: text (line breaks kept, for List I / List II questions), an
// optional diagram, four options with the correct one picked, and the
// explanation students see after submitting.
export default function QuestionDrawer({ sections, question, defaultSectionId, isSaving, onSave, onClose }: QuestionDrawerProps) {
  const [form, setForm] = useState<QuestionInput>(() => ({
    sectionId: question?.sectionId ?? defaultSectionId,
    text: question?.text ?? '',
    imageUrl: question?.imageUrl ?? '',
    imagePosition: question?.imagePosition ?? 'belowText',
    options: question?.options ?? ['', '', '', ''],
    correctIndex: question?.correctIndex ?? 0,
    explanation: question?.explanation ?? '',
  }));
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;
  const set = (patch: Partial<QuestionInput>) => setForm((f) => ({ ...f, ...patch }));
  const hasImage = Boolean(form.imageUrl);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <Drawer as="form" size="lg" onClose={onClose} onSubmit={submit}>
      <DrawerHeader onClose={onClose}>
        <DrawerTitle>{question ? 'Edit question' : 'New question'}</DrawerTitle>
      </DrawerHeader>
      <DrawerBody className={styles.body}>
        <FormField label="Section" htmlFor="q-section">
          <Select id="q-section" value={form.sectionId} onChange={(e) => set({ sectionId: e.target.value })}>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          label={hasImage ? 'Question (optional with an image)' : 'Question'}
          htmlFor="q-text"
          hint="Line breaks are kept. Tables: use Add table / Edit table below (they're stored as | a | b | lines). Maths goes between $ signs ($\frac{a}{b}$)."
        >
          <Textarea id="q-text" value={form.text} onChange={(e) => set({ text: e.target.value })} rows={6} required={!hasImage} />
        </FormField>
        <TableTools text={form.text} onChange={(text) => set({ text })} />
        <Preview text={form.text} />
        <FormField label="Image" hint="Optional. An image can show the whole question with its options, as on NTA's papers.">
          <ImageField value={form.imageUrl ?? ''} onChange={(imageUrl) => set({ imageUrl })} upload={upload} />
        </FormField>
        {hasImage && (
          <fieldset className={styles.placement}>
            <legend className={styles.legend}>Where the image goes</legend>
            {IMAGE_PLACES.map(({ value, label }) => (
              <label key={value} className={cx(styles.place, form.imagePosition === value && styles.placeOn)}>
                <input type="radio" name="image-position" checked={form.imagePosition === value} onChange={() => set({ imagePosition: value })} />
                <PlaceSketch at={value} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        )}
        <fieldset className={styles.options}>
          <legend className={styles.legend}>{hasImage ? 'Options (tick the correct one; text optional when the image shows them)' : 'Options (tick the correct one)'}</legend>
          {form.options.map((option, i) => (
            <label key={i} className={cx(styles.option, form.correctIndex === i && styles.correct)}>
              <input type="radio" name="correct" checked={form.correctIndex === i} onChange={() => set({ correctIndex: i })} aria-label={`Option ${OPTION_LETTERS[i]} is correct`} />
              <span className={styles.letter}>{OPTION_LETTERS[i]}</span>
              <Textarea
                value={option}
                onChange={(e) => set({ options: form.options.map((o, j) => (j === i ? e.target.value : o)) })}
                rows={1}
                required={!hasImage}
                aria-label={`Option ${OPTION_LETTERS[i]}`}
                className={styles.optionText}
              />
            </label>
          ))}
        </fieldset>
        <FormField label="Explanation (shown after the test)" htmlFor="q-explanation">
          <Textarea id="q-explanation" value={form.explanation} onChange={(e) => set({ explanation: e.target.value })} rows={4} />
        </FormField>
        <TableTools text={form.explanation ?? ''} onChange={(explanation) => set({ explanation })} />
        <Preview text={form.explanation ?? ''} />
      </DrawerBody>
      <DrawerFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save question'}
        </Button>
      </DrawerFooter>
    </Drawer>
  );
}
