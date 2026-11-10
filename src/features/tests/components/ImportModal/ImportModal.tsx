'use client';

import { useState } from 'react';
import type { ImportResult } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import Textarea from '@/shared/ui/Textarea';
import styles from './ImportModal.module.css';

const SAMPLE = [
  'section,question,option_a,option_b,option_c,option_d,answer,explanation',
  '"Paper 1","Which of the following is a characteristic of good teaching?","It is authoritarian","It is learner-centred","It ignores feedback","It relies only on lectures",B,"Good teaching puts the learner at the centre."',
  '"Paper 1","Match List I with List II:\nList I: (a) Ordinal (b) Nominal\nList II: (i) Ranks (ii) Labels","(a)-(i), (b)-(ii)","(a)-(ii), (b)-(i)","Both are (i)","Both are (ii)",A,"Ordinal scales rank; nominal scales label."',
].join('\n');

interface ImportModalProps {
  isImporting: boolean;
  onImport: (csv: string) => Promise<ImportResult>;
  onClose: () => void;
}

// Bulk add questions from a spreadsheet saved as CSV. Nothing is imported
// while any row has a problem; the rows to fix are listed.
export default function ImportModal({ isImporting, onImport, onClose }: ImportModalProps) {
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setCsv(await file.text());
    setResult(null);
  };

  const submit = async () => {
    const outcome = await onImport(csv);
    setResult(outcome);
    if (!outcome.errors.length) setCsv('');
  };

  const sampleHref = `data:text/csv;charset=utf-8,${encodeURIComponent(SAMPLE)}`;

  return (
    <Modal onClose={onClose} className={styles.panel}>
      <ModalHeader title="Import questions from CSV" onClose={onClose} />
      <div className={styles.body}>
        <p className={styles.help}>
          Columns: <code>section, question, option_a, option_b, option_c, option_d, answer, explanation</code>. The answer is A, B, C or D. In Excel use{' '}
          <em>Save As → CSV UTF-8</em>. New section names become sections worth 2 marks each, with no negative marking.{' '}
          <a href={sampleHref} download="mock-test-sample.csv" className={styles.link}>
            Download a sample file
          </a>
        </p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} className={styles.file} aria-label="Choose a CSV file" />
        <Textarea
          value={csv}
          onChange={(e) => {
            setCsv(e.target.value);
            setResult(null);
          }}
          rows={8}
          placeholder="…or paste the CSV here"
          aria-label="CSV contents"
          className={styles.csv}
        />
        {result && result.errors.length > 0 && (
          <div className={styles.errors} role="alert">
            <strong>Nothing was imported. Fix these rows and try again:</strong>
            <ul>
              {result.errors.map((e) => (
                <li key={`${e.row}-${e.message}`}>{e.message}</li>
              ))}
            </ul>
          </div>
        )}
        {result && !result.errors.length && (
          <p className={styles.success} role="status">
            Imported {result.imported} question(s).
          </p>
        )}
      </div>
      <div className={styles.footer}>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button onClick={submit} disabled={!csv.trim() || isImporting}>
          {isImporting ? 'Importing…' : 'Import'}
        </Button>
      </div>
    </Modal>
  );
}
