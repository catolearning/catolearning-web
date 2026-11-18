'use client';

import type { RefObject } from 'react';
import cx from '@/shared/lib/cx';
import { formatNumber } from '@/shared/lib/format';
import { PAGE_SIZES } from './usePaging';
import styles from './Pagination.module.css';

interface PaginationProps {
  /** Rows matching the search and filters, over all pages. */
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  /** e.g. "students", for "Showing 1–50 of 1,240 students". */
  noun?: string;
  /** The list's top, scrolled back into view on a new page when it's above the screen. */
  topRef?: RefObject<HTMLElement | null>;
}

/** The page numbers to show: the first, the last, and two either side of the current one, with gaps. */
function pagesAround(page: number, count: number): (number | 'gap')[] {
  const wanted = new Set([1, count, page - 2, page - 1, page, page + 1, page + 2].filter((p) => p >= 1 && p <= count));
  const sorted = [...wanted].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? (['gap', p] as const) : [p]));
}

// The bar under an admin list: which rows are showing, the page numbers, and rows per page. It stays
// out of the way of short lists (nothing to page through at the smallest size).
export default function Pagination({ total, page, pageSize, onPage, onPageSize, noun = 'rows', topRef }: PaginationProps) {
  if (total <= PAGE_SIZES[0]) return null;
  const count = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, count);
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(total, current * pageSize);
  const go = (p: number) => {
    onPage(p);
    // Back to the top of the list (not the page) when it has scrolled away.
    const top = topRef?.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });
  };
  return (
    <nav className={styles.bar} aria-label="Pages">
      <p className={styles.showing}>{`Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)} ${noun}`}</p>
      {count > 1 && (
        <ul className={styles.pages}>
          <li>
            <button type="button" className={styles.step} onClick={() => go(current - 1)} disabled={current === 1} aria-label="Previous page">
              ‹
            </button>
          </li>
          {pagesAround(current, count).map((p, i) =>
            p === 'gap' ? (
              <li key={`gap-${i}`} className={styles.gap} aria-hidden="true">
                …
              </li>
            ) : (
              <li key={p}>
                <button type="button" className={cx(styles.page, p === current && styles.current)} onClick={() => go(p)} aria-current={p === current ? 'page' : undefined}>
                  {formatNumber(p)}
                </button>
              </li>
            )
          )}
          <li>
            <button type="button" className={styles.step} onClick={() => go(current + 1)} disabled={current === count} aria-label="Next page">
              ›
            </button>
          </li>
        </ul>
      )}
      <label className={styles.size}>
        <span>Rows per page</span>
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {PAGE_SIZES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
