'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import RichText from '@/features/tests/components/RichText';
import { tableToMarkdown, type TableRows } from '@/features/tests/lib/markdownTable';
import Button from '@/shared/ui/Button';
import { IconClose, IconPlus } from '@/shared/ui/icons';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import styles from './TableEditor.module.css';
import { LAYER } from '@/shared/lib/layers';

interface TableEditorProps {
  rows: TableRows;
  /** Editing a table already in the text (it can be removed), or adding a new one. */
  isNew: boolean;
  onSave: (rows: TableRows) => void;
  onRemove: () => void;
  onClose: () => void;
}

// A grid for a question's table: type in the cells, add or remove rows and columns, and see it as
// students will. It's written back into the text as a Markdown table, the form the exam renders.
// Rendered on <body> because the question form is a <form>: Enter in a cell mustn't submit it.
export default function TableEditor({ rows: initial, isNew, onSave, onClose, onRemove }: TableEditorProps) {
  const [rows, setRows] = useState<TableRows>(() => initial.map((r) => [...r]));
  // On phones the preview starts folded, so the grid gets the screen.
  const [showPreview, setShowPreview] = useState(() => typeof window === 'undefined' || window.matchMedia('(min-width: 768px)').matches);
  const columns = rows[0]?.length ?? 0;
  const cellId = (r: number, c: number) => `table-cell-${r}-${c}`;
  // The cell to focus once it exists (a row or column just added renders on the next pass).
  const pending = useRef<[number, number] | null>(null);
  const focus = (r: number, c: number) => {
    const cell = document.getElementById(cellId(r, c));
    if (cell) cell.focus();
    else pending.current = [r, c];
  };
  useEffect(() => {
    if (!pending.current) return;
    document.getElementById(cellId(...pending.current))?.focus();
    pending.current = null;
  }, [rows]);

  const setCell = (r: number, c: number, value: string) => setRows((all) => all.map((row, i) => (i === r ? row.map((v, j) => (j === c ? value : v)) : row)));
  const addRow = (after = rows.length - 1) => {
    setRows((all) => [...all.slice(0, after + 1), Array(columns).fill(''), ...all.slice(after + 1)]);
    focus(after + 1, 0);
  };
  const removeRow = (r: number) => setRows((all) => all.filter((_, i) => i !== r));
  const addColumn = () => {
    setRows((all) => all.map((row, i) => [...row, i === 0 ? `Column ${columns + 1}` : '']));
    focus(0, columns);
  };
  const removeColumn = (c: number) => setRows((all) => all.map((row) => row.filter((_, j) => j !== c)));

  // Enter goes down a row (adding one at the bottom), like a spreadsheet.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (r === rows.length - 1) addRow(r);
    else focus(r + 1, c);
  };

  return createPortal(
    <Modal onClose={onClose} zIndex={LAYER.nested} className={styles.modal}>
      <ModalHeader title={isNew ? 'Add a table' : 'Edit table'} onClose={onClose} />
      <div className={styles.body}>
        <p className={styles.hint}>The first row is the heading. Enter moves down a row; Tab moves across.</p>
        <div className={styles.scroll}>
          <table className={styles.grid}>
            <thead>
              <tr>
                {Array.from({ length: columns }, (_, c) => (
                  <th key={c} scope="col" className={styles.columnTools}>
                    {columns > 1 && (
                      <button type="button" className={styles.remove} onClick={() => removeColumn(c)} aria-label={`Remove column ${c + 1}`} title="Remove column">
                        <IconClose />
                      </button>
                    )}
                  </th>
                ))}
                <th aria-hidden="true" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r} className={r === 0 ? styles.headRow : undefined}>
                  {row.map((cell, c) => (
                    <td key={c}>
                      <input
                        id={cellId(r, c)}
                        value={cell}
                        onChange={(e) => setCell(r, c, e.target.value)}
                        onKeyDown={(e) => onKeyDown(e, r, c)}
                        className={styles.cell}
                        aria-label={r === 0 ? `Heading, column ${c + 1}` : `Row ${r}, column ${c + 1}`}
                        placeholder={r === 0 ? 'Heading' : ''}
                      />
                    </td>
                  ))}
                  <td className={styles.rowTools}>
                    {r > 0 && (
                      <button type="button" className={styles.remove} onClick={() => removeRow(r)} aria-label={`Remove row ${r}`} title="Remove row">
                        <IconClose />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.adders}>
          <Button size="sm" variant="secondary" onClick={() => addRow()}>
            <IconPlus /> Row
          </Button>
          <Button size="sm" variant="secondary" onClick={addColumn} disabled={columns >= 8}>
            <IconPlus /> Column
          </Button>
        </div>
        <div className={styles.preview}>
          <button type="button" className={styles.previewToggle} aria-expanded={showPreview} onClick={() => setShowPreview((v) => !v)}>
            {showPreview ? 'Hide preview' : 'Show preview'}
          </button>
          {showPreview && <RichText text={tableToMarkdown(rows)} />}
        </div>
      </div>
      <div className={styles.footer}>
        {!isNew && (
          <Button variant="ghost" className={styles.delete} onClick={onRemove}>
            Remove table
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onSave(rows)}>{isNew ? 'Add table' : 'Save table'}</Button>
      </div>
    </Modal>,
    document.body
  );
}
