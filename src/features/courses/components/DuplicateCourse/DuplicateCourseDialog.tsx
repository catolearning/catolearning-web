'use client';

import { useState, type FormEvent } from 'react';
import Button from '@/shared/ui/Button';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import styles from './DuplicateCourse.module.css';

interface DuplicateCourseDialogProps {
  courseTitle: string;
  /** Admins: the series the course comes with, which the copy may join. Educators: none. */
  series?: { testSeries: string[]; liveSeries: string[] } | null;
  /** Makes the copy and resolves to its id; it rejects with the reason on failure. */
  onDuplicate: (title: string, includeSeries: boolean) => Promise<string>;
  onDone: (id: string) => void;
  onClose: () => void;
}

// "Duplicate course": name the copy (and, for admins, whether it joins the original's series), then
// open it in the editor. The copy is a draft that shares the library's videos and PDFs.
export default function DuplicateCourseDialog({ courseTitle, series, onDuplicate, onDone, onClose }: DuplicateCourseDialogProps) {
  const [title, setTitle] = useState(`Copy of ${courseTitle}`);
  const [includeSeries, setIncludeSeries] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const names = series ? [...series.testSeries, ...series.liveSeries] : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onDone(await onDuplicate(title.trim(), includeSeries && names.length > 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t duplicate the course');
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} className={styles.panel}>
      <ModalHeader title="Duplicate course" onClose={onClose} />
      <form onSubmit={submit} className={styles.body}>
        <p className={styles.lead}>
          Makes a new draft with the same details, modules and lessons, to change as you like. The original stays as it is. Lessons use the same videos
          and PDFs from the libraries; students, payments and ratings stay with the original.
        </p>
        <FormField label="Title of the copy">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus />
        </FormField>
        {names.length > 0 && (
          <label className={styles.check}>
            <input type="checkbox" checked={includeSeries} onChange={(e) => setIncludeSeries(e.target.checked)} />
            <span>
              {`Also include the copy in what the original comes with: ${names.join(', ')}`}
            </span>
          </label>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !title.trim()}>
            {busy ? 'Duplicating…' : 'Duplicate'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
