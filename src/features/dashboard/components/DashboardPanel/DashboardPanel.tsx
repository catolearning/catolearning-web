import type { ReactNode } from 'react';
import Link from 'next/link';
import cx from '@/shared/lib/cx';
import styles from './DashboardPanel.module.css';

// "Latest X" card on the dashboards: title + "View all" link over a compact
// fixed-layout table.
// Cells truncate by default; `nowrap` columns (e.g. amounts) never do.
export interface DashboardColumn<T> {
  key: string;
  /** Column name for screen readers; the design shows no header row. */
  label: string;
  width: string;
  render: (row: T) => ReactNode;
  muted?: boolean;
  nowrap?: boolean;
  capitalize?: boolean;
}

interface DashboardPanelProps<T> {
  title: string;
  viewAllHref: string;
  columns: DashboardColumn<T>[];
  rows: T[];
  emptyLabel: string;
  className?: string;
}

export default function DashboardPanel<T extends { _id: string }>({ title, viewAllHref, columns, rows, emptyLabel, className }: DashboardPanelProps<T>) {
  return (
    <section className={cx(styles.panel, className)}>
      <div className={styles.header}>
        <h2 className={styles.title}>{title}</h2>
        <Link href={viewAllHref} className={styles.viewAll}>
          View all
        </Link>
      </div>
      <table className={styles.table}>
        <thead className="sr-only">
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={styles.tbody}>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className={styles.empty}>
                {emptyLabel}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={row._id}>
              {columns.map((col) => (
                <td
                  key={col.key}
                  style={{ width: col.width }}
                  className={cx(
                    styles.cell,
                    col.nowrap ? styles.nowrap : styles.truncate,
                    col.muted && styles.muted,
                    col.capitalize && styles.capitalize
                  )}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
