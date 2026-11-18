'use client';

import { useCallback, useState } from 'react';

export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 50;

/** The URL's value for `name`, read once (admin lists render only in the browser, after sign-in). */
const fromUrl = (name: string) => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get(name));

/** Writes the page into the address without a navigation, so Back and shared links keep the place. */
function toUrl(entries: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(entries)) {
    if (value == null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  window.history.replaceState(window.history.state, '', url);
}

/**
 * Which page of a list is showing, and how many rows a page has, kept in the address (`?page=3`,
 * `?pageSize=100`; another `key` for a second list on the same page). Page 1 and the default size
 * leave the address clean.
 */
export function usePaging(key = 'page') {
  const sizeKey = `${key}Size`;
  const [page, setPageState] = useState(() => Math.max(1, Math.floor(Number(fromUrl(key))) || 1));
  const [pageSize, setSizeState] = useState(() => {
    const size = Number(fromUrl(sizeKey));
    return (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE;
  });

  const setPage = useCallback(
    (next: number) => {
      const value = Math.max(1, Math.floor(next));
      setPageState(value);
      toUrl({ [key]: value > 1 ? String(value) : null });
    },
    [key]
  );
  const setPageSize = useCallback(
    (size: number) => {
      setSizeState(size);
      setPageState(1);
      toUrl({ [sizeKey]: size !== DEFAULT_PAGE_SIZE ? String(size) : null, [key]: null });
    },
    [key, sizeKey]
  );
  return { page, pageSize, setPage, setPageSize };
}

export type Paging = ReturnType<typeof usePaging>;
