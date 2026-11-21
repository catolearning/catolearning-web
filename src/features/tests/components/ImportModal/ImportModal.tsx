'use client';

import { useState } from 'react';
import { AI_IMPORT_PROMPT } from '@/features/tests/lib/importPrompt';
import type { ImportResult } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import styles from './ImportModal.module.css';

const SAMPLE_CSV = [
  'section,question,option_a,option_b,option_c,option_d,answer,explanation',
  '"Paper 1","Which of the following is a characteristic of good teaching?","It is authoritarian","It is learner-centered","It ignores feedback","It relies only on lectures",B,"Good teaching puts the learner at the center."',
  '"Paper 1","Match List I with List II:\nList I: (a) Ordinal (b) Nominal\nList II: (i) Ranks (ii) Labels","(a)-(i), (b)-(ii)","(a)-(ii), (b)-(i)","Both are (i)","Both are (ii)",A,"Ordinal scales rank; nominal scales label."',
].join('\n');

const SAMPLE_JSON = JSON.stringify(
  {
    questions: [
      {
        section: 'Paper 2',
        question: 'Price rises from ₹10 to ₹12 and quantity demanded falls as below:\n\n| Price (₹) | Quantity |\n|---|---|\n| 10 | 100 |\n| 12 | 90 |\n\nWhat is the price elasticity of demand?',
        options: ['$-0.5$', '$-1$', '$-2$', '$-0.25$'],
        answer: 'A',
        explanation: '$e_d = \\frac{\\Delta Q / Q}{\\Delta P / P} = \\frac{-10/100}{2/10} = -0.5$',
      },
    ],
  },
  null,
  2
);

type ImportFile = { csv: string } | { json: string };

interface ImportModalProps {
  isImporting: boolean;
  onImport: (file: ImportFile) => Promise<ImportResult>;
  onClose: () => void;
}

// JSON (what the AI prompt produces) starts with { or [; anything else is CSV.
const asImportFile = (text: string): ImportFile => (/^\s*(```|[{[])/.test(text) ? { json: text } : { csv: text });

// Bulk add questions from the JSON an AI makes out of a question paper (tables
// and maths kept), or from a spreadsheet saved as CSV. Nothing is imported
// while any question has a problem; the ones to fix are listed.
export default function ImportModal({ isImporting, onImport, onClose }: ImportModalProps) {
  const toast = useToast();
  const [content, setContent] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [figuresNeeded, setFiguresNeeded] = useState(0);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setContent(await file.text());
    setResult(null);
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_IMPORT_PROMPT);
      toast.success('Prompt copied. Paste it into the AI with the question paper.');
    } catch {
      toast.error("Couldn't copy. Select the prompt below and copy it by hand.");
    }
  };

  const submit = async () => {
    const outcome = await onImport(asImportFile(content));
    setResult(outcome);
    setFiguresNeeded((content.match(/\[FIGURE NEEDED\]/g) ?? []).length);
    if (!outcome.errors.length) setContent('');
  };

  const download = (text: string, type: string) => `data:${type};charset=utf-8,${encodeURIComponent(text)}`;

  return (
    <Modal onClose={onClose} className={styles.panel}>
      <ModalHeader title="Import questions" onClose={onClose} />
      <div className={styles.body}>
        <section className={styles.step}>
          <h3 className={styles.stepTitle}>From a question paper, with AI</h3>
          <ol className={styles.steps}>
            <li>
              <Button size="sm" variant="secondary" onClick={copyPrompt}>
                Copy AI prompt
              </Button>{' '}
              and paste it into ChatGPT, Claude or Gemini.
            </li>
            <li>Attach the question paper (PDF or photos) and send it.</li>
            <li>Paste the JSON it replies with below, or save it as a .json file and choose it.</li>
          </ol>
          <p className={styles.help}>
            Tables are kept as Markdown tables and equations as LaTeX between <code>$</code> signs, and both show properly in the exam. Questions marked{' '}
            <code>[FIGURE NEEDED]</code> need their diagram added afterwards.{' '}
            <a href={download(SAMPLE_JSON, 'application/json')} download="mock-test-sample.json" className={styles.link}>
              Download a sample JSON
            </a>
          </p>
          <details className={styles.prompt}>
            <summary>Show the prompt</summary>
            <pre>{AI_IMPORT_PROMPT}</pre>
          </details>
        </section>
        <section className={styles.step}>
          <h3 className={styles.stepTitle}>From a spreadsheet (CSV)</h3>
          <p className={styles.help}>
            Columns: <code>section, question, option_a, option_b, option_c, option_d, answer, explanation</code>. The answer is A, B, C or D. In Excel use{' '}
            <em>Save As → CSV UTF-8</em>.{' '}
            <a href={download(SAMPLE_CSV, 'text/csv')} download="mock-test-sample.csv" className={styles.link}>
              Download a sample CSV
            </a>
          </p>
        </section>
        <p className={styles.help}>New section names become sections worth 2 marks each, with no negative marking.</p>
        <input
          type="file"
          accept=".json,.csv,application/json,text/csv"
          onChange={(e) => readFile(e.target.files?.[0])}
          className={styles.file}
          aria-label="Choose a JSON or CSV file"
        />
        <Textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setResult(null);
          }}
          rows={8}
          placeholder="…or paste the JSON or CSV here"
          aria-label="File contents"
          className={styles.csv}
        />
        {result && result.errors.length > 0 && (
          <div className={styles.errors} role="alert">
            <strong>Nothing was imported. Fix these and try again:</strong>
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
            {figuresNeeded > 0 && ` ${figuresNeeded} of them say [FIGURE NEEDED]: open each one and add its image.`}
          </p>
        )}
      </div>
      <div className={styles.footer}>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button onClick={submit} disabled={!content.trim() || isImporting}>
          {isImporting ? 'Importing…' : 'Import'}
        </Button>
      </div>
    </Modal>
  );
}
