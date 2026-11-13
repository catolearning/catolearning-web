'use client';

import { useState } from 'react';
import { KIND_LABELS } from '@/features/bin/lib/kinds';
import { useBin, useEmptyBin, usePurgeBinItem, useRestoreBinItem } from '@/features/bin/queries/bin';
import type { BinEntry } from '@/features/bin/types';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import EmptyState from '@/shared/ui/EmptyState';
import QueryState from '@/shared/ui/QueryState';
import { FilteredList, dateFilter, optionsFrom } from '@/shared/data-table/FilterBar';
import { useToast } from '@/shared/ui/Toast';
import { formatDateTime } from '@/shared/lib/format';
import styles from './BinView.module.css';

const DAY_MS = 24 * 60 * 60 * 1000;

/** "in 6 days", "in 5 hours", "within the hour". */
function timeLeft(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 60 * 60 * 1000) return 'within the hour';
  if (ms < DAY_MS) return `in ${Math.round(ms / (60 * 60 * 1000))} hours`;
  const days = Math.round(ms / DAY_MS);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

// Deleted content (/admin/bin), kept 7 days: restore it as it was, or delete
// it for good now. Students, admins, enrollments and payments aren't binned.
export default function BinView() {
  const binQuery = useBin();
  const restore = useRestoreBinItem();
  const purge = usePurgeBinItem();
  const empty = useEmptyBin();
  const toast = useToast();
  const [purging, setPurging] = useState<BinEntry | null>(null);
  const [emptying, setEmptying] = useState(false);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Bin</h2>
          <p className={styles.intro}>
            Deleted courses, mock tests, videos, PDFs, educators, testimonials, coupons, campaigns and bundles stay here for 7 days, then they&apos;re deleted for good (videos and PDFs
            from Bunny too). Restore puts an item back exactly as it was. Students, admins, enrollments and payments aren&apos;t kept here.
          </p>
        </div>
        {!!binQuery.data?.length && (
          <Button variant="danger" size="sm" onClick={() => setEmptying(true)} disabled={empty.isPending}>
            Empty Bin
          </Button>
        )}
      </div>

      <QueryState queries={[binQuery]}>
        {(items) =>
          items.length ? (
            <FilteredList
              rows={items}
              searchKeys={['label', 'detail', 'deletedByName']}
              filters={[
                {
                  id: 'kind',
                  label: 'All types',
                  options: optionsFrom(items, (i) => ({
                    value: i.kind,
                    label: KIND_LABELS[i.kind] ?? i.kind,
                  })),
                  test: (i, v) => i.kind === v,
                },
                {
                  id: 'by',
                  label: 'Deleted by anyone',
                  options: optionsFrom(items, (i) => i.deletedByName),
                  test: (i, v) => i.deletedByName === v,
                },
                dateFilter<BinEntry>((i) => i.deletedAt, 'Deleted any time'),
              ]}
              placeholder="Search deleted items…"
            >
              {(shown) => (
                <div className={styles.scroll}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Item</th>
                        <th scope="col">Type</th>
                        <th scope="col">Deleted</th>
                        <th scope="col">Gone for good</th>
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((item) => (
                        <tr key={item._id}>
                          <td>
                            <span className={styles.label}>{item.label}</span>
                            {item.detail && <span className={styles.detail}>{item.detail}</span>}
                          </td>
                          <td>
                            <Badge>{KIND_LABELS[item.kind] ?? item.kind}</Badge>
                          </td>
                          <td className={styles.nowrap}>
                            {formatDateTime(item.deletedAt)}
                            {item.deletedByName && <span className={styles.detail}>by {item.deletedByName}</span>}
                          </td>
                          <td className={styles.nowrap}>{timeLeft(item.purgeAt)}</td>
                          <td className={styles.actions}>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={restore.isPending}
                              onClick={() =>
                                restore.mutate(item._id, {
                                  onSuccess: () => toast.success(`"${item.label}" restored`),
                                  onError: (error) => toast.error(error.message),
                                })
                              }
                            >
                              Restore
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setPurging(item)}>
                              Delete forever
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </FilteredList>
          ) : (
            <EmptyState>The Bin is empty.</EmptyState>
          )
        }
      </QueryState>

      {purging && (
        <ConfirmDialog
          title="Delete this forever?"
          message={`"${purging.label}" will be deleted for good${purging.kind === 'video' || purging.kind === 'videoCollection' || purging.kind === 'file' ? ', including its files on Bunny' : ''}. This can't be undone.`}
          confirmLabel="Delete forever"
          onCancel={() => setPurging(null)}
          onConfirm={() => {
            const target = purging;
            setPurging(null);
            purge.mutate(target._id, { onSuccess: () => toast.success('Deleted for good'), onError: (error) => toast.error(error.message) });
          }}
        />
      )}
      {emptying && (
        <ConfirmDialog
          title="Empty the Bin?"
          message={`Everything in it (${binQuery.data?.length ?? 0} item${binQuery.data?.length === 1 ? '' : 's'}) will be deleted for good, including videos and PDFs on Bunny. This can't be undone.`}
          confirmLabel="Empty Bin"
          onCancel={() => setEmptying(false)}
          onConfirm={() => {
            setEmptying(false);
            empty.mutate(undefined, { onSuccess: () => toast.success('Bin emptied'), onError: (error) => toast.error(error.message) });
          }}
        />
      )}
    </div>
  );
}
