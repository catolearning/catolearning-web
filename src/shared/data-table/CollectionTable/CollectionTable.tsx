'use client';

import { useState, type ReactNode } from 'react';
import Button from '@/shared/ui/Button';
import SearchInput from '@/shared/ui/SearchInput';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { IconPlus, IconEdit, IconTrash } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './CollectionTable.module.css';

export interface Column<T> {
  key: string;
  label: string;
  /** Defaults to the row's value at `key`. */
  render?: (row: T) => ReactNode;
}

type Row = { _id: string };

interface RowActionsProps<T> {
  row: T;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  deleteLabel?: string;
}

function RowActions<T>({ row, onEdit, onDelete, deleteLabel = 'Delete' }: RowActionsProps<T>) {
  return (
    <>
      {onEdit && (
        <button type="button" onClick={() => onEdit(row)} aria-label="Edit" className={styles.edit}>
          <IconEdit className={styles.actionIcon} />
        </button>
      )}
      {onDelete && (
        <button type="button" onClick={() => onDelete(row)} aria-label={deleteLabel} title={deleteLabel} className={styles.delete}>
          <IconTrash className={styles.actionIcon} />
        </button>
      )}
    </>
  );
}

const cellValue = <T extends Row>(col: Column<T>, row: T): ReactNode =>
  col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '');

// Generic PocketBase-style collection table: search + create + row actions.
// Pages supply columns/rows/handlers; this owns the search filter and the
// delete confirmation step.
interface DeleteText {
  label: string;
  title: string;
  message: string;
  confirm: string;
}

interface CollectionTableProps<T extends Row> {
  columns: Column<T>[];
  rows: T[];
  searchKeys?: (keyof T & string)[];
  onNew?: () => void;
  newHref?: string;
  newLabel?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  /** Hides the delete button on rows it returns false for. */
  canDelete?: (row: T) => boolean;
  /** Wording for the delete button and its confirmation, when it isn't a plain delete; a function words it per row. */
  deleteText?: DeleteText | ((row: T) => DeleteText);
  emptyLabel?: string;
}

export default function CollectionTable<T extends Row>({
  columns,
  rows,
  searchKeys = [],
  onNew,
  newHref,
  newLabel = 'New',
  onEdit,
  onDelete,
  canDelete,
  deleteText,
  emptyLabel = 'No records yet.',
}: CollectionTableProps<T>) {
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<T | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter((row) => searchKeys.some((key) => String(row[key] ?? '').toLowerCase().includes(q)))
    : rows;

  const hasActions = Boolean(onEdit || onDelete);
  const requestDelete = onDelete ? setPendingDelete : undefined;
  const deleteFor = (row: T) => (canDelete && !canDelete(row) ? undefined : requestDelete);
  const textFor = (row: T) => (typeof deleteText === 'function' ? deleteText(row) : deleteText);
  const pendingText = pendingDelete ? textFor(pendingDelete) : undefined;
  const [primary, ...rest] = columns;

  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        {searchKeys.length > 0 ? <SearchInput value={query} onChange={setQuery} className={styles.search} /> : <div />}

        {newHref ? (
          <Button href={newHref}>
            <IconPlus className={styles.plus} /> {newLabel}
          </Button>
        ) : (
          onNew && (
            <Button onClick={onNew}>
              <IconPlus className={styles.plus} /> {newLabel}
            </Button>
          )
        )}
      </div>

      {/* Desktop: full table */}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead className={styles.thead}>
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={styles.th}>
                  {col.label}
                </th>
              ))}
              {hasActions && <th className={cx(styles.th, styles.right)}>Actions</th>}
            </tr>
          </thead>
          <tbody className={styles.tbody}>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={columns.length + (hasActions ? 1 : 0)} className={styles.emptyCell}>
                  {emptyLabel}
                </td>
              </tr>
            )}
            {filtered.map((row) => (
              <tr key={row._id} className={styles.row}>
                {columns.map((col) => (
                  <td key={col.key} className={styles.td}>
                    {cellValue(col, row)}
                  </td>
                ))}
                {hasActions && (
                  <td className={styles.actionsCell}>
                    <RowActions row={row} onEdit={onEdit} onDelete={deleteFor(row)} deleteLabel={textFor(row)?.label} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: stacked cards — the first column is the card's header
          (usually an avatar/thumbnail + name), the rest render as
          label/value rows so nothing needs a sideways scroll to read. */}
      <div className={styles.cards}>
        {filtered.length === 0 && <p className={styles.empty}>{emptyLabel}</p>}
        {filtered.map((row) => (
          <div key={row._id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardPrimary}>{cellValue(primary, row)}</div>
              {hasActions && (
                <div className={styles.cardActions}>
                  <RowActions row={row} onEdit={onEdit} onDelete={deleteFor(row)} deleteLabel={textFor(row)?.label} />
                </div>
              )}
            </div>
            {rest.length > 0 && (
              <div className={styles.cardFields}>
                {rest.map((col) => (
                  <div key={col.key} className={styles.cardField}>
                    <span className={styles.cardLabel}>{col.label}</span>
                    <span className={styles.cardValue}>{cellValue(col, row)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {pendingDelete && onDelete && (
        <ConfirmDialog
          title={pendingText?.title ?? 'Delete this record?'}
          message={pendingText?.message ?? "This can't be undone."}
          confirmLabel={pendingText?.confirm}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            onDelete(pendingDelete);
            setPendingDelete(null);
          }}
        />
      )}
    </div>
  );
}
