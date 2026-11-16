'use client';

import { useMemo, useState } from 'react';
import { useAddCollegeStudents } from '@/features/people/queries/colleges';
import { useStudents } from '@/features/people/queries/students';
import { parsePastedPeople } from '@/features/people/lib/pastedPeople';
import type { College, CollegeStudentsAdded } from '@/features/people/types';
import cx from '@/shared/lib/cx';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import SearchInput from '@/shared/ui/SearchInput';
import Spinner from '@/shared/ui/Spinner';
import Textarea from '@/shared/ui/Textarea';
import styles from './AddCollegeStudents.module.css';

type Tab = 'choose' | 'paste';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// "Add students" on a college's page: tick students who already have accounts, and/or paste emails
// (one per line, or "Name, email" from a spreadsheet). Both go in one save; the summary says who was
// added, moved from another college or given a new account.
export default function AddCollegeStudents({ college, onClose }: { college: College; onClose: () => void }) {
  const studentsQuery = useStudents();
  const add = useAddCollegeStudents(college._id);
  const [tab, setTab] = useState<Tab>('choose');
  const [query, setQuery] = useState('');
  const [onlyFree, setOnlyFree] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pasted, setPasted] = useState('');
  const [result, setResult] = useState<CollegeStudentsAdded | null>(null);

  const candidates = useMemo(() => (studentsQuery.data ?? []).filter((s) => s.college?._id !== college._id), [studentsQuery.data, college._id]);
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return candidates.filter((s) => {
      if (onlyFree && s.college) return false;
      const text = `${s.name} ${s.email} ${s.college?.name ?? ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [candidates, query, onlyFree]);
  const parsed = useMemo(() => parsePastedPeople(pasted), [pasted]);

  const allShownPicked = shown.length > 0 && shown.every((s) => picked.has(s._id));
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleShown = () =>
    setPicked((prev) => {
      const next = new Set(prev);
      for (const s of shown) {
        if (allShownPicked) next.delete(s._id);
        else next.add(s._id);
      }
      return next;
    });

  const moving = candidates.filter((s) => picked.has(s._id) && s.college).length;
  const total = picked.size + parsed.people.length;
  const save = async () => setResult(await add.mutateAsync({ studentIds: [...picked], people: parsed.people }));

  if (result) {
    const lines = [
      result.added && `${plural(result.added, 'student')} added`,
      result.moved && `${plural(result.moved, 'student')} moved here from another college`,
      result.created && `${plural(result.created, 'new student account')} made from emails (they sign in with Google using that email)`,
      result.alreadyIn && `${plural(result.alreadyIn, 'student was', 'students were')} already in it`,
    ].filter(Boolean) as string[];
    return (
      <Modal onClose={onClose} className={styles.panel}>
        <ModalHeader title={`Added to ${college.name}`} onClose={onClose} />
        <div className={styles.body}>
          <ul className={styles.summary}>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
            {!lines.length && !result.skipped.length && <li>Nothing changed.</li>}
          </ul>
          {result.skipped.length > 0 && (
            <div className={styles.skipped}>
              <p>Left out:</p>
              <ul>
                {result.skipped.map((s) => (
                  <li key={s.email}>
                    {s.email} {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className={styles.footer}>
          <Button onClick={onClose}>Done</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} className={styles.panel} closeOnEscape={!total}>
      <ModalHeader title={`Add students to ${college.name}`} onClose={onClose} />
      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'choose'} className={cx(styles.tab, tab === 'choose' && styles.active)} onClick={() => setTab('choose')}>
          Choose students{picked.size ? ` (${picked.size})` : ''}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'paste'} className={cx(styles.tab, tab === 'paste' && styles.active)} onClick={() => setTab('paste')}>
          Paste emails{parsed.people.length ? ` (${parsed.people.length})` : ''}
        </button>
      </div>

      {tab === 'choose' ? (
        <>
          <div className={styles.tools}>
            <SearchInput value={query} onChange={setQuery} placeholder="Search name, email or college…" clearable autoFocus />
            <div className={styles.toolRow}>
              <label className={styles.check}>
                <input type="checkbox" checked={allShownPicked} onChange={toggleShown} disabled={!shown.length} />
                Select all {shown.length ? `(${shown.length})` : ''}
              </label>
              <label className={styles.check}>
                <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
                Only students in no college
              </label>
            </div>
          </div>
          <div className={styles.list}>
            {studentsQuery.isPending ? (
              <Spinner />
            ) : !shown.length ? (
              <p className={styles.empty}>
                {candidates.length ? 'No students match.' : 'Every student is already in this college.'} New students can be added by email in Paste emails.
              </p>
            ) : (
              shown.map((s) => (
                <label key={s._id} className={cx(styles.row, picked.has(s._id) && styles.rowPicked)}>
                  <input type="checkbox" checked={picked.has(s._id)} onChange={() => toggle(s._id)} />
                  <span className={styles.who}>
                    <span className={styles.name}>{s.name}</span>
                    <span className={styles.email}>{s.email}</span>
                  </span>
                  {s.college && <span className={styles.from}>In {s.college.name}</span>}
                </label>
              ))
            )}
          </div>
        </>
      ) : (
        <div className={styles.body}>
          <p className={styles.help}>
            One student per line: an email, or a name and email (copy the two columns from a spreadsheet). Emails without an account get a new student account in this
            college, which becomes theirs when they sign in with Google using that email.
          </p>
          <Textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={9}
            placeholder={'anu.mathew@gmail.com\nRahul K, rahulk@gmail.com'}
            aria-label="Student emails"
            className={styles.paste}
            autoFocus
          />
          {pasted.trim() && (
            <p className={styles.help}>
              {plural(parsed.people.length, 'email')} found
              {parsed.unreadable.length > 0 && (
                <span className={styles.warn}>
                  {' '}
                  · {plural(parsed.unreadable.length, 'line')} without an email will be left out ({parsed.unreadable.slice(0, 2).join('; ')}
                  {parsed.unreadable.length > 2 ? '…' : ''})
                </span>
              )}
            </p>
          )}
        </div>
      )}

      <div className={styles.footer}>
        {add.isError && (
          <p className={styles.error} role="alert">
            {add.error.message}
          </p>
        )}
        <p className={styles.count}>{moving > 0 ? `${plural(moving, 'student')} will move from another college.` : ''}</p>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={!total || add.isPending}>
          {add.isPending ? 'Adding…' : total ? `Add ${plural(total, 'student')}` : 'Add students'}
        </Button>
      </div>
    </Modal>
  );
}
