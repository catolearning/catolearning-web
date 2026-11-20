'use client';

import { usePageAccess } from '@/shared/lib/pageAccess';
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Button from '@/shared/ui/Button';
import FilterBar, { useListSearch, type ListFilter } from '@/shared/data-table/FilterBar';
import Pagination, { usePaging, type RemoteList } from '@/shared/data-table/Pagination';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { IconPlus, IconEdit, IconTrash } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './CollectionTable.module.css';

export interface Column<T> {
  key: string;
  label: string;
  /** Defaults to the row's value at `key`. */
  render?: (row: T) => ReactNode;
  /**
   * What the column sorts by when its header is clicked. Columns without `render` sort by their
   * value; a rendered column sorts only if given this. `false` turns sorting off for the column.
   */
  sort?: ((row: T) => string | number | null | undefined) | false;
}

type SortState = { key: string; dir: 'asc' | 'desc' } | null;

const sorterFor = <T extends Row>(col: Column<T>) =>
  col.sort === false ? null : col.sort ?? (col.render ? null : (row: T) => (row as Record<string, unknown>)[col.key] as string | number | null | undefined);

// Numbers by size, text alphabetically (2 before 10), blanks last either way.
const compare = (a: string | number | null | undefined, b: string | number | null | undefined) => {
  if (a == null || a === '') return b == null || b === '' ? 0 : 1;
  if (b == null || b === '') return -1;
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
};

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
        <button type="button" onClick={() => onEdit(row)} aria-label="Edit" title="Edit" className={styles.edit}>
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

// A click anywhere on a row opens it, unless it landed on something with its own job.
const opensRow = (e: MouseEvent) => !(e.target as HTMLElement).closest('a, button, input, select, textarea, label, [role="button"]') && !window.getSelection()?.toString();

const cellValue = <T extends Row>(col: Column<T>, row: T): ReactNode =>
  col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '');

// Generic PocketBase-style collection table: search, filters, create and row
// actions. Pages supply columns/rows/handlers/filters; this owns the search
// state and the delete confirmation step.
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
  /** Extra searchable text per row, for values not in a plain field (a linked student's name). */
  searchText?: (row: T) => string;
  /** Dropdowns next to the search box. */
  filters?: ListFilter<T>[];
  searchPlaceholder?: string;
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
  /** Names the rows in "Showing 1–50 of 1,240 students". */
  noun?: string;
  /** The address key for its page (`?page=`), when two lists share a page. */
  pageKey?: string;
  /**
   * A list the server pages through: `rows` is the page showing, and the search, filters and page
   * live in `list` (useRemoteList), which the view sends to its API. Without it, every row is here
   * and is searched, filtered and paged in the browser.
   */
  /** More buttons beside New (Change order); shown only to those who may change the list. */
  actions?: ReactNode;
  remote?: { list: RemoteList; total: number; all: number; isFetching?: boolean };
}

export default function CollectionTable<T extends Row>({
  columns,
  rows,
  searchKeys = [],
  searchText,
  filters,
  searchPlaceholder,
  onNew: onNewProp,
  newHref: newHrefProp,
  newLabel = 'New',
  onEdit: onEditProp,
  onDelete: onDeleteProp,
  canDelete,
  deleteText,
  emptyLabel = 'No records yet.',
  noun,
  pageKey = 'page',
  actions,
  remote,
}: CollectionTableProps<T>) {
  // A view-only role sees the list without Add, Edit or Delete.
  const canChange = usePageAccess() === 'manage';
  const onNew = canChange ? onNewProp : undefined;
  const newHref = canChange ? newHrefProp : undefined;
  const onEdit = canChange ? onEditProp : undefined;
  const onDelete = canChange ? onDeleteProp : undefined;
  const [pendingDelete, setPendingDelete] = useState<T | null>(null);
  // Click a header to sort by it; again to reverse; a third time back to the list's own order.
  const [sort, setSort] = useState<SortState>(null);
  const local = useListSearch(rows, { searchKeys, searchText, filters: remote ? [] : filters });
  const localPaging = usePaging(pageKey);
  const topRef = useRef<HTMLDivElement>(null);
  // The search box and dropdowns: run here over every row, or (remote) by the server.
  const list = remote
    ? {
        ...local,
        query: remote.list.query,
        setQuery: remote.list.setQuery,
        values: remote.list.values,
        setValue: remote.list.setValue,
        clear: remote.list.clear,
        isFiltering: remote.list.isFiltering,
        hasSearch: true,
        filters: remote.list.filters.map((f) => ({ ...f, test: () => true })) as ListFilter<T>[],
        filtered: rows,
        total: remote.all,
        shown: remote.total,
      }
    : {
        // A new search or filter starts at page 1 (the remote list does this itself).
        ...local,
        setQuery: (q: string) => (local.setQuery(q), localPaging.setPage(1)),
        setValue: (id: string, v: string) => (local.setValue(id, v), localPaging.setPage(1)),
        clear: () => (local.clear(), localPaging.setPage(1)),
      };
  const paging = remote ? remote.list : localPaging;
  const matching = remote ? remote.total : local.filtered.length;
  const anyRows = remote ? remote.all > 0 : rows.length > 0;
  // After deleting the last rows of the last page, its previous page shows.
  const pageCount = Math.max(1, Math.ceil(matching / paging.pageSize));
  const page = Math.min(paging.page, pageCount);
  const sortCol = sort && !remote ? columns.find((c) => c.key === sort.key) : undefined;
  const sortBy = sortCol ? sorterFor(sortCol) : null;
  const ordered = sortBy ? [...local.filtered].sort((a, b) => compare(sortBy(a), sortBy(b)) * (sort!.dir === 'asc' ? 1 : -1)) : local.filtered;
  const filtered = remote ? rows : ordered.slice((page - 1) * paging.pageSize, page * paging.pageSize);
  const cycleSort = (key: string) =>
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));
  const empty = list.isFiltering && anyRows ? 'Nothing matches. Try other words or clear the filters.' : emptyLabel;

  const hasActions = Boolean(onEdit || onDelete);
  const requestDelete = onDelete ? setPendingDelete : undefined;
  const deleteFor = (row: T) => (canDelete && !canDelete(row) ? undefined : requestDelete);
  const textFor = (row: T) => (typeof deleteText === 'function' ? deleteText(row) : deleteText);
  const pendingText = pendingDelete ? textFor(pendingDelete) : undefined;
  const [primary, ...rest] = columns;
  const newButton = newHref ? (
    <Button href={newHref}>
      <IconPlus className={styles.plus} /> {newLabel}
    </Button>
  ) : (
    onNew && (
      <Button onClick={onNew}>
        <IconPlus className={styles.plus} /> {newLabel}
      </Button>
    )
  );
  // With nothing at all yet, the empty message offers the first step right there.
  const emptyContent = (
    <>
      <span>{empty}</span>
      {!anyRows && newButton && <span className={styles.emptyAction}>{newButton}</span>}
    </>
  );

  return (
    <div ref={topRef} className={cx(styles.root, remote?.isFetching && styles.fetching)}>
      <FilterBar
        state={list}
        placeholder={searchPlaceholder}
        actions={
          canChange && actions ? (
            <>
              {actions}
              {newButton}
            </>
          ) : (
            newButton
          )
        }
      />

      {/* Desktop: full table */}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead className={styles.thead}>
            <tr>
              {columns.map((col) => {
                // Server-paged lists keep the server's order (newest first).
                const sortable = !remote && Boolean(sorterFor(col));
                const dir = sort?.key === col.key ? sort.dir : null;
                return (
                  <th key={col.key} className={styles.th} aria-sort={dir ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {sortable ? (
                      <button type="button" className={styles.sortButton} onClick={() => cycleSort(col.key)}>
                        {col.label}
                        <span className={cx(styles.sortMark, dir && styles.sortActive)} aria-hidden="true">
                          {dir === 'desc' ? '↓' : dir === 'asc' ? '↑' : '↕'}
                        </span>
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
              {hasActions && <th className={cx(styles.th, styles.right)}>Actions</th>}
            </tr>
          </thead>
          <tbody className={styles.tbody}>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={columns.length + (hasActions ? 1 : 0)} className={styles.emptyCell}>
                  {emptyContent}
                </td>
              </tr>
            )}
            {filtered.map((row) => (
              <tr
                key={row._id}
                className={cx(styles.row, onEdit && styles.clickable)}
                onClick={onEdit ? (e) => opensRow(e) && onEdit(row) : undefined}
              >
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
        {filtered.length === 0 && <div className={styles.empty}>{emptyContent}</div>}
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

      <Pagination total={matching} page={page} pageSize={paging.pageSize} onPage={paging.setPage} onPageSize={paging.setPageSize} noun={noun} topRef={topRef} />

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
