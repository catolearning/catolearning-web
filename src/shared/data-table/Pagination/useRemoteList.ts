'use client';

import { useEffect, useState } from 'react';
import type { FilterOption } from '@/shared/data-table/FilterBar';
import { usePaging } from './usePaging';

/** A filter the server applies: its dropdown, without a `test` (rows aren't all here to test). */
export interface RemoteFilter {
  id: string;
  label: string;
  options: FilterOption[];
}

/** One page of a server-paged list, as its API returns it. */
export interface RemotePage<T> {
  rows: T[];
  /** Rows matching the search and filters, over all pages. */
  total: number;
  /** Rows without any search or filter, for "12 of 1,240". */
  all: number;
}

/** What a server-paged list's API is asked: the page, its size, the search and each filter's value. */
export type RemoteParams = { page: number; size: number; q: string } & Record<string, string | number>;

/**
 * The search, filters and page of a list the server pages through (Payments, Students, Enrollments…).
 * The view passes `params` to its query and hands the whole state to CollectionTable's `remote`.
 * Typing waits a moment before searching, and any new search or filter goes back to page 1.
 */
export function useRemoteList(filters: RemoteFilter[], key = 'page') {
  const paging = usePaging(key);
  const [query, setQueryState] = useState('');
  const [debounced, setDebounced] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const { setPage } = paging;

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const setQuery = (next: string) => {
    setQueryState(next);
    setPage(1);
  };
  const setValue = (id: string, value: string) => {
    setValues((v) => ({ ...v, [id]: value }));
    setPage(1);
  };
  const clear = () => {
    setQueryState('');
    setDebounced('');
    setValues({});
    setPage(1);
  };

  const active = Object.fromEntries(Object.entries(values).filter(([, v]) => v));
  const params: RemoteParams = { page: paging.page, size: paging.pageSize, q: debounced, ...active };
  return { ...paging, query, setQuery, values, setValue, clear, filters, params, isFiltering: Boolean(query.trim()) || Object.keys(active).length > 0 };
}

export type RemoteList = ReturnType<typeof useRemoteList>;
