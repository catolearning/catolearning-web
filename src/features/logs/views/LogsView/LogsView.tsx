'use client';

import { useEffect, useState } from 'react';
import { useLogs, useLogStats } from '@/features/logs/queries/logs';
import type { LogEntry, LogFilters, LogLevel, LogRange } from '@/features/logs/types';
import cx from '@/shared/lib/cx';
import { formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import SearchInput from '@/shared/ui/SearchInput';
import Select from '@/shared/ui/Select';
import Toggle from '@/shared/ui/Toggle';
import LogsChart from '@/features/logs/components/LogsChart';
import LogDetail from '@/features/logs/components/LogDetail';
import { LEVEL_LABEL, LEVEL_TONE } from '@/features/logs/lib/levels';
import styles from './LogsView.module.css';

const AUTO_REFRESH_MS = 10_000;
const AUTO_REFRESH_KEY = 'logs:auto-refresh';

// Remembered per browser; storage can be unavailable (private mode), so it's best effort.
const readAutoRefresh = () => {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(AUTO_REFRESH_KEY) === 'on';
  } catch {
    return false;
  }
};

const statusClass = (status: number) => (status >= 500 ? styles.status5xx : status >= 400 ? styles.status4xx : styles.status2xx);

const userLabel = (entry: LogEntry) => (entry.user ? entry.user.email ?? 'Deleted account' : '—');

// The API's request log, laid out like PocketBase's: filters, a requests
// chart, then every request newest first; click one for its details.
export default function LogsView() {
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState<LogFilters>({ search: '', level: '', range: '24h' });
  const [selected, setSelected] = useState<LogEntry | null>(null);
  // Admin pages only render in the browser (the role gate waits for the session), so storage can be read up front.
  const [autoRefresh, setAutoRefresh] = useState(readAutoRefresh);

  const changeAutoRefresh = (on: boolean) => {
    setAutoRefresh(on);
    try {
      localStorage.setItem(AUTO_REFRESH_KEY, on ? 'on' : 'off');
    } catch {
      // Not remembered; it still works for this visit.
    }
  };

  // Waits for a pause in typing before querying.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.search === searchText.trim() ? f : { ...f, search: searchText.trim() })), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const refreshMs = autoRefresh ? AUTO_REFRESH_MS : false;
  const logsQuery = useLogs(filters, refreshMs);
  const statsQuery = useLogStats(filters, refreshMs);
  const refresh = () => Promise.all([logsQuery.refetch(), statsQuery.refetch()]);

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Search URL, IP, status, error or user id…" clearable className={styles.search} />
        <Select value={filters.level} onChange={(e) => setFilters((f) => ({ ...f, level: e.target.value as LogLevel | '' }))} aria-label="Level" className={styles.select}>
          <option value="">All levels</option>
          <option value="info">Info</option>
          <option value="warn">Warning (4xx)</option>
          <option value="error">Error (5xx)</option>
        </Select>
        <Select value={filters.range} onChange={(e) => setFilters((f) => ({ ...f, range: e.target.value as LogRange }))} aria-label="Time range" className={styles.select}>
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
        </Select>
        <Button variant="secondary" onClick={refresh} disabled={logsQuery.isFetching || statsQuery.isFetching}>
          {logsQuery.isFetching || statsQuery.isFetching ? 'Refreshing…' : 'Refresh'}
        </Button>
        <div className={styles.auto}>
          <Toggle checked={autoRefresh} onChange={changeAutoRefresh} aria-labelledby="logs-auto-refresh" />
          <span id="logs-auto-refresh">Auto-refresh</span>
        </div>
      </div>

      <QueryState queries={[statsQuery]}>{(stats) => <LogsChart stats={stats} range={filters.range} />}</QueryState>

      <QueryState queries={[logsQuery]}>
        {(data) => {
          const entries = data.pages.flatMap((page) => page.items);
          if (!entries.length) return <p className={styles.empty}>No requests match these filters.</p>;
          return (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Level</th>
                      <th scope="col">Request</th>
                      <th scope="col">Status</th>
                      <th scope="col">Duration</th>
                      <th scope="col">IP</th>
                      <th scope="col">User</th>
                      <th scope="col">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry._id} className={styles.row} onClick={() => setSelected(entry)}>
                        <td>
                          <Badge tone={LEVEL_TONE[entry.level]}>{LEVEL_LABEL[entry.level]}</Badge>
                        </td>
                        <td className={styles.request}>
                          {/* The row is clickable; this button gives keyboard users the same. */}
                          <button type="button" className={styles.open} onClick={() => setSelected(entry)}>
                            <span className={styles.method}>{entry.method}</span> {entry.url}
                          </button>
                          {entry.error && <span className={styles.error}>{entry.error.split('\n')[0]}</span>}
                        </td>
                        <td>
                          <span className={cx(styles.status, statusClass(entry.status))}>{entry.status}</span>
                        </td>
                        <td className={styles.nowrap}>{entry.durationMs} ms</td>
                        <td className={styles.nowrap}>{entry.ip ?? '—'}</td>
                        <td className={styles.user}>{userLabel(entry)}</td>
                        <td className={styles.nowrap}>{formatDateTime(entry.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {logsQuery.hasNextPage && (
                <div className={styles.more}>
                  <Button variant="secondary" onClick={() => logsQuery.fetchNextPage()} disabled={logsQuery.isFetchingNextPage}>
                    {logsQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
                  </Button>
                </div>
              )}
            </>
          );
        }}
      </QueryState>

      <p className={styles.note}>
        API requests from the last 7 days. Older ones are deleted automatically.{autoRefresh && ' Auto-refresh updates this page every 10 seconds while it’s open.'}
      </p>

      {selected && <LogDetail entry={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
