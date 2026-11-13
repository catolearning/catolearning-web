'use client';

import type { ReactNode } from 'react';
import FilterBar from './FilterBar';
import { useListSearch, type ListSearch } from './filtering';
import styles from './FilterBar.module.css';

interface FilteredListProps<T> extends ListSearch<T> {
  rows: T[];
  placeholder?: string;
  /** Renders the rows left after searching and filtering (never empty). */
  children: (rows: T[]) => ReactNode;
}

// A search/filter bar over any list (cards, grids), for screens that hold
// their rows inside a QueryState callback where a hook can't be called.
export default function FilteredList<T>({ rows, placeholder, children, ...search }: FilteredListProps<T>) {
  const list = useListSearch(rows, search);
  return (
    <div className={styles.list}>
      {rows.length > 1 && <FilterBar state={list} placeholder={placeholder} />}
      {list.filtered.length ? children(list.filtered) : <p className={styles.none}>Nothing matches. Try other words or clear the filters.</p>}
    </div>
  );
}
