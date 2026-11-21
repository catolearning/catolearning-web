'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import RichText from '@/features/tests/components/RichText';
import { EQUATION_PIECES } from '@/features/tests/lib/latex';
import cx from '@/shared/lib/cx';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import styles from './EquationEditor.module.css';
import { LAYER } from '@/shared/lib/layers';

interface EquationEditorProps {
  latex: string;
  display: boolean;
  isNew: boolean;
  /** Options sit in a line, so their equations always stay in the sentence. */
  inlineOnly?: boolean;
  onSave: (latex: string, display: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
}

// Writing an equation without knowing LaTeX: buttons add the pieces (fractions, powers, Greek
// letters, ready-made economics formulas), and the preview shows it as students will see it.
// Rendered on <body> because the question form is a <form>.
export default function EquationEditor({ latex: initial, display: initialDisplay, isNew, inlineOnly = false, onSave, onRemove, onClose }: EquationEditorProps) {
  const [latex, setLatex] = useState(initial);
  const [display, setDisplay] = useState(inlineOnly ? false : initialDisplay);
  const [group, setGroup] = useState(EQUATION_PIECES[0].group);
  const box = useRef<HTMLTextAreaElement>(null);

  // Adds a piece where the cursor is, then puts the cursor in its first empty {} to type into.
  const add = (piece: string) => {
    const el = box.current;
    const start = el?.selectionStart ?? latex.length;
    const end = el?.selectionEnd ?? start;
    const next = latex.slice(0, start) + piece + latex.slice(end);
    setLatex(next);
    const slot = piece.indexOf('{}');
    const caret = start + (slot >= 0 ? slot + 1 : piece.length);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  const pieces = EQUATION_PIECES.find((g) => g.group === group)!;

  return createPortal(
    <Modal onClose={onClose} zIndex={LAYER.nested} className={styles.modal}>
      <ModalHeader title={isNew ? 'Add an equation' : 'Edit equation'} onClose={onClose} />
      <div className={styles.body}>
        <div className={styles.groups} role="tablist" aria-label="Pieces">
          {EQUATION_PIECES.map((g) => (
            <button key={g.group} type="button" role="tab" aria-selected={g.group === group} className={cx(styles.group, g.group === group && styles.groupOn)} onClick={() => setGroup(g.group)}>
              {g.group}
            </button>
          ))}
        </div>
        <div className={styles.pieces}>
          {pieces.items.map((p) => (
            <button
              key={p.latex}
              type="button"
              className={cx(styles.piece, group === 'Economics' && styles.pieceWide)}
              title={p.title ?? p.latex}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(p.latex)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className={styles.label} htmlFor="equation-latex">
          The equation (LaTeX)
        </label>
        <textarea
          id="equation-latex"
          ref={box}
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          rows={3}
          spellCheck={false}
          className={styles.input}
          placeholder="e.g. \frac{a}{b}, or click the buttons above"
          autoFocus
        />

        {!inlineOnly && (
          <div className={styles.modes} role="radiogroup" aria-label="Where it goes">
            <label className={cx(styles.mode, !display && styles.modeOn)}>
              <input type="radio" checked={!display} onChange={() => setDisplay(false)} />
              In the sentence
            </label>
            <label className={cx(styles.mode, display && styles.modeOn)}>
              <input type="radio" checked={display} onChange={() => setDisplay(true)} />
              On its own line, centered
            </label>
          </div>
        )}

        <div className={styles.preview}>
          <span className={styles.previewLabel}>Preview</span>
          {latex.trim() ? (
            <RichText text={display ? `$$\n${latex}\n$$` : `$${latex}$`} />
          ) : (
            <span className={styles.empty}>Your equation shows here.</span>
          )}
          <span className={styles.hint}>Red text means something isn&apos;t written right, e.g. a missing closing brace.</span>
        </div>
      </div>
      <div className={styles.footer}>
        {!isNew && (
          <Button variant="ghost" className={styles.delete} onClick={onRemove}>
            Remove equation
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onSave(latex, display)} disabled={!latex.trim()}>
          {isNew ? 'Add equation' : 'Save equation'}
        </Button>
      </div>
    </Modal>,
    document.body
  );
}
