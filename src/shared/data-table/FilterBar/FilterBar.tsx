'use client';

import type { ReactNode } from 'react';
import SearchInput from '@/shared/ui/SearchInput';
import Select from '@/shared/ui/Select';
import type { ListSearchState } from './filtering';
import styles from './FilterBar.module.css';

interface FilterBarProps<T> {
  /** `shown`: how many match, when that isn't `filtered.length` (a server-paged list has one page here). */
  state: ListSearchState<T> & { shown?: number };
  placeholder?: string;
  /** Buttons on the right (New, Upload…). */
  actions?: ReactNode;
}

// The search box and filter dropdowns above an admin list, with a count and
// Clear once anything narrows it.
export default function FilterBar<T>({ state, placeholder = 'Search…', actions }: FilterBarProps<T>) {
  const { query, setQuery, values, setValue, clear, isFiltering, hasSearch, filters, filtered, total } = state;
  // Nothing to search yet: only the actions (New…) show.
  if (!total)
    return actions ? (
      <div className={styles.bar}>
        <div />
        {actions}
      </div>
    ) : null;
  return (
    <div className={styles.bar}>
      <div className={styles.controls}>
        {hasSearch && <SearchInput value={query} onChange={setQuery} placeholder={placeholder} clearable className={styles.search} aria-label="Search" />}
        {filters.map((f) => (
          <Select
            key={f.id}
            size="sm"
            value={values[f.id] ?? ''}
            onChange={(e) => setValue(f.id, e.target.value)}
            aria-label={f.label}
            className={styles.select}
          >
            <option value="">{f.label}</option>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        ))}
        {isFiltering && (
          <span className={styles.count} role="status">
            {(state.shown ?? filtered.length).toLocaleString('en-IN')} of {total.toLocaleString('en-IN')}
            <button type="button" onClick={clear} className={styles.clear}>
              Clear
            </button>
          </span>
        )}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
