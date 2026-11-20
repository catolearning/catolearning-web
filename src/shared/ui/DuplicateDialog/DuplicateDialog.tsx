'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Button from '@/shared/ui/Button';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import styles from './DuplicateDialog.module.css';

interface DuplicateDialogProps {
  /** "Duplicate course", "Duplicate study material". */
  heading: string;
  /** What a copy keeps and what stays with the original. */
  lead: ReactNode;
  /** The original's title; the copy starts as "Copy of …". */
  sourceTitle: string;
  /** An optional tick box, e.g. "Also include the copy in …"; left out when there's nothing to include. */
  option?: string | null;
  /** Makes the copy and resolves to its id; it rejects with the reason on failure. */
  onDuplicate: (title: string, withOption: boolean) => Promise<string>;
  onDone: (id: string) => void;
  onClose: () => void;
}

// The window behind every "Duplicate" in the admin panel: name the copy, maybe tick one option,
// then go to the copy. Courses and study materials both use it.
export default function DuplicateDialog({ heading, lead, sourceTitle, option, onDuplicate, onDone, onClose }: DuplicateDialogProps) {
  const [title, setTitle] = useState(`Copy of ${sourceTitle}`);
  const [ticked, setTicked] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onDone(await onDuplicate(title.trim(), Boolean(option) && ticked));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t make the copy');
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} className={styles.panel}>
      <ModalHeader title={heading} onClose={onClose} />
      <form onSubmit={submit} className={styles.body}>
        <p className={styles.lead}>{lead}</p>
        <FormField label="Title of the copy">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus />
        </FormField>
        {option && (
          <label className={styles.check}>
            <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} />
            <span>{option}</span>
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

/** The "Duplicate" text button that opens it, as on each row of Courses and Study materials. */
export const duplicateLinkClass = styles.link;
