'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/features/activity/components/PresenceAvatars';
import { describeValue, fieldLabel, linkFor, pageLabel, sentence } from '@/features/activity/lib/describe';
import { useActivity } from '@/features/activity/queries/activity';
import type { ActivityEntry, ActivityFilters, ActivityRange } from '@/features/activity/types';
import { ADMIN_PAGES } from '@/shared/permissions';
import QueryState from '@/shared/ui/QueryState';
import SearchInput from '@/shared/ui/SearchInput';
import Select from '@/shared/ui/Select';
import styles from './ActivityView.module.css';
import Pagination, { usePaging } from '@/shared/data-table/Pagination';
import cx from '@/shared/lib/cx';

const ACTIONS = ['created', 'updated', 'deleted', 'restored', 'imported', 'reordered'];

const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

function Entry({ entry }: { entry: ActivityEntry }) {
  const name = entry.user.name || entry.user.email || 'A deleted account';
  const href = linkFor(entry);
  const { verb, thing } = sentence(entry);
  // A run of saves (autosave, typing) shows its first and last time.
  const span = timeOf(entry.startedAt) !== timeOf(entry.createdAt) ? `${timeOf(entry.startedAt)}–${timeOf(entry.createdAt)}` : timeOf(entry.createdAt);
  return (
    <li className={styles.entry}>
      <Avatar person={{ name, image: entry.user.image }} size={34} />
      <div className={styles.body}>
        <p className={styles.line}>
          <strong>{name}</strong> {verb} {thing}{' '}
          {entry.label &&
            (href ? (
              <Link href={href} className={styles.label}>
                “{entry.label}”
              </Link>
            ) : (
              <span className={styles.labelPlain}>“{entry.label}”</span>
            ))}
        </p>
        {entry.changes.length > 0 && (
          <ul className={styles.changes}>
            {entry.changes.map((c) => (
              <li key={c.field} className={styles.change}>
                <span className={styles.field}>{fieldLabel(c.field)}</span>
                {'to' in c || 'from' in c ? (
                  <>
                    {'from' in c && (
                      <>
                        <s className={styles.from}>{describeValue(c.from)}</s>
                        <span aria-hidden="true">→</span>
                        <span className="sr-only">to</span>
                      </>
                    )}
                    <span className={styles.to}>{'to' in c ? describeValue(c.to) : 'changed'}</span>
                  </>
                ) : (
                  <span className={styles.to}>changed</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className={styles.meta}>
          <time dateTime={entry.createdAt}>{span}</time>
          {entry.page && <span>· {pageLabel(entry.page)}</span>}
          {entry.viaAssistant && <span>· via Claude</span>}
        </p>
      </div>
    </li>
  );
}

// Who changed what in the admin panel: every save, newest first, grouped by day, with the fields
// that changed (old → new when short enough to show). Live presence is in the top bar.
export default function ActivityView() {
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState<ActivityFilters>({ search: '', userId: '', page: '', action: '', range: '7d' });

  // The results' page, in the address as ?pageNo= (`page` names the admin-page filter here).
  const paging = usePaging('pageNo');
  const topRef = useRef<HTMLDivElement>(null);
  const { setPage } = paging;

  // Waits for a pause in typing before querying; a new search starts at page 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (filters.search === searchText.trim()) return;
      setFilters((f) => ({ ...f, search: searchText.trim() }));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, filters.search, setPage]);

  const query = useActivity(filters, paging.page, paging.pageSize);
  const people = query.data?.people ?? [];
  const set = (patch: Partial<ActivityFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Search by what was changed, e.g. a course or coupon…" clearable className={styles.search} />
        <Select value={filters.userId} onChange={(e) => set({ userId: e.target.value })} aria-label="Person" className={styles.select}>
          <option value="">Everyone</option>
          {people.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select value={filters.page} onChange={(e) => set({ page: e.target.value })} aria-label="Page" className={styles.select}>
          <option value="">All pages</option>
          {ADMIN_PAGES.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
          <option value="staff">Staff &amp; roles</option>
        </Select>
        <Select value={filters.action} onChange={(e) => set({ action: e.target.value })} aria-label="What was done" className={styles.select}>
          <option value="">Any change</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a[0].toUpperCase() + a.slice(1)}
            </option>
          ))}
        </Select>
        <Select value={filters.range} onChange={(e) => set({ range: e.target.value as ActivityRange })} aria-label="Time range" className={styles.select}>
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="365d">Last year</option>
        </Select>
      </div>

      <QueryState queries={[query]}>
        {(data) => {
          const entries = data.items;
          if (!entries.length) return <p className={styles.empty}>No changes match these filters.</p>;
          const days: { day: string; entries: ActivityEntry[] }[] = [];
          for (const entry of entries) {
            const day = dayOf(entry.createdAt);
            if (days.at(-1)?.day === day) days.at(-1)!.entries.push(entry);
            else days.push({ day, entries: [entry] });
          }
          return (
            <div ref={topRef} className={cx(query.isPlaceholderData && styles.fetching)}>
              {days.map((d) => (
                <section key={d.day} className={styles.day} aria-label={d.day}>
                  <h2 className={styles.dayTitle}>{d.day}</h2>
                  <ul className={styles.list}>
                    {d.entries.map((entry) => (
                      <Entry key={entry._id} entry={entry} />
                    ))}
                  </ul>
                </section>
              ))}
              <Pagination total={data.total} page={paging.page} pageSize={paging.pageSize} onPage={paging.setPage} onPageSize={paging.setPageSize} noun="changes" topRef={topRef} />
            </div>
          );
        }}
      </QueryState>

      <p className={styles.note}>
        Every change made in this panel, kept for a year. Saves to the same thing by the same person within ten minutes count as one change. Changes from before
        16 November 2026 weren&apos;t recorded.
      </p>
    </div>
  );
}
