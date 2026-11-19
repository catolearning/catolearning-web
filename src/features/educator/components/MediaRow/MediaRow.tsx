'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Input from '@/shared/ui/Input';
import cx from '@/shared/lib/cx';
import styles from './MediaRow.module.css';

interface MediaRowProps {
  title: string;
  meta: string;
  /** A video's thumbnail; PDFs show a badge instead. */
  thumbnail?: CSSProperties;
  /** e.g. "Processing on Bunny…" while a video encodes. */
  note?: string;
  /** Their own upload's approval: waiting, or rejected with the admin's note. */
  approval?: 'approved' | 'pending' | 'rejected';
  approvalNote?: string;
  /** Absent when they may not: someone else's item, or their Rename and delete switch is off. */
  onRename?: (name: string) => Promise<unknown>;
  onDelete?: () => Promise<unknown>;
  noun: 'video' | 'PDF';
}

// One of an educator's own videos or PDFs: its name (renamed in place, lessons or study materials using it follow) and a
// delete that asks first. The server refuses deleting one a lesson uses, and says so.
export default function MediaRow({ title, meta, thumbnail, note, approval, approvalNote, onRename, onDelete, noun }: MediaRowProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(title);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim() === title) return setEditing(false);
    if (onRename && (await run(() => onRename(name.trim())))) setEditing(false);
  };

  return (
    <li className={styles.row}>
      {thumbnail ? <span className={styles.thumb} style={thumbnail} aria-hidden="true" /> : <span className={cx(styles.thumb, styles.pdf)}>PDF</span>}
      <div className={styles.body}>
        {editing ? (
          <form onSubmit={save} className={styles.rename}>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus aria-label={`New name for ${title}`} />
            <Button type="submit" size="sm" disabled={busy}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => (setEditing(false), setName(title))}>
              Cancel
            </Button>
          </form>
        ) : (
          <p className={styles.title}>{title}</p>
        )}
        <p className={styles.meta}>{meta}</p>
        {approval === 'pending' && <p className={styles.pending}>Waiting for an admin’s approval. You can use it in lessons once it’s approved.</p>}
        {approval === 'rejected' && <p className={styles.rejected}>{`Not approved: ${approvalNote || 'no reason given'}`}</p>}
        {note && <p className={styles.note}>{note}</p>}
        {error && <p className={styles.error}>{error}</p>}
      </div>
      {!editing && (onRename || onDelete) && (
        <div className={styles.actions}>
          {onRename && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              Rename
            </Button>
          )}
          {onDelete && (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
              Delete
            </Button>
          )}
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title={`Delete this ${noun}?`}
          message={`“${title}” goes to the Bin. An admin can bring it back within 7 days. A ${noun} that a lesson uses can’t be deleted: take it off the lesson first.`}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setConfirming(false);
            if (onDelete) await run(onDelete);
          }}
        />
      )}
    </li>
  );
}
