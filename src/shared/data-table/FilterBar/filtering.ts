import { useState } from 'react';

export interface FilterOption {
  value: string;
  label: string;
}

/** One dropdown above a list: "All <label>" plus its options. */
export interface ListFilter<T> {
  id: string;
  label: string;
  options: FilterOption[];
  test: (row: T, value: string) => boolean;
}

export interface ListSearch<T> {
  /** Row fields matched by the search box. */
  searchKeys?: (keyof T & string)[];
  /** Extra searchable text per row (names of linked records, labels). */
  searchText?: (row: T) => string;
  filters?: ListFilter<T>[];
}

const DAY = 86_400_000;

/** The "When" choices, shared with server-paged lists (src/server/paging.ts `since`). */
export const DATE_OPTIONS: FilterOption[] = [
  { value: '1', label: 'Last 24 hours' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last year' },
];

/** A "When" filter over a date field: last 7, 30, 90 or 365 days. */
export function dateFilter<T>(get: (row: T) => string | null | undefined, label = 'Any time'): ListFilter<T> {
  return {
    id: 'date',
    label,
    options: DATE_OPTIONS,
    test: (row, days) => {
      const at = get(row);
      return Boolean(at) && Date.now() - new Date(at as string).getTime() <= Number(days) * DAY;
    },
  };
}

/** Options from the values the rows actually hold, sorted by label, without repeats. */
export function optionsFrom<T>(rows: T[], get: (row: T) => FilterOption | string | null | undefined): FilterOption[] {
  const seen = new Map<string, FilterOption>();
  for (const row of rows) {
    const got = get(row);
    if (!got) continue;
    const option = typeof got === 'string' ? { value: got, label: got } : got;
    if (option.value && !seen.has(option.value)) seen.set(option.value, option);
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
}

const fold = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

// Search and dropdown state for one list. Every word typed must appear
// somewhere in the row, so "anu paid" finds Anu's rows in any order.
export function useListSearch<T>(rows: T[], { searchKeys = [], searchText, filters = [] }: ListSearch<T>): ListSearchState<T> {
  const [query, setQuery] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});

  const words = fold(query).split(/\s+/).filter(Boolean);
  const active = filters.filter((f) => values[f.id]);
  // Admin lists are a few thousand rows at most, so filtering each render is cheap.
  const filtered =
    !words.length && !active.length
      ? rows
      : rows.filter((row) => {
          if (!active.every((f) => f.test(row, values[f.id]))) return false;
          if (!words.length) return true;
          const haystack = fold([...searchKeys.map((k) => String(row[k] ?? '')), searchText?.(row) ?? ''].join(' '));
          return words.every((w) => haystack.includes(w));
        });

  return {
    query,
    setQuery,
    values,
    setValue: (id: string, value: string) => setValues((v) => ({ ...v, [id]: value })),
    clear: () => {
      setQuery('');
      setValues({});
    },
    isFiltering: words.length > 0 || active.length > 0,
    hasSearch: searchKeys.length > 0 || Boolean(searchText),
    filters,
    filtered,
    total: rows.length,
  };
}

/** What FilterBar shows and changes: the search, the dropdowns and what they let through. */
export interface ListSearchState<T> {
  query: string;
  setQuery: (query: string) => void;
  values: Record<string, string>;
  setValue: (id: string, value: string) => void;
  clear: () => void;
  isFiltering: boolean;
  hasSearch: boolean;
  filters: ListFilter<T>[];
  filtered: T[];
  total: number;
}
