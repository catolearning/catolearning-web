'use client';

import Link from 'next/link';
import { useUndoDelete } from '@/features/bin';
import { LIVE_STATE_LABEL, liveStateOf } from '@/features/tests/lib/live';
import { useCreateLiveTest, useDeleteLiveTest, useLiveSeriesList, useLiveTests, useMockTests, useUpdateLiveTest } from '@/features/tests/queries/mockTests';
import type { LiveSeries, LiveTest, LiveTestInput, MockTestSummary } from '@/features/tests/types';
import { useState } from 'react';
import Button from '@/shared/ui/Button';
import BulkSchedule from './BulkSchedule';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './LiveTestsAdminView.module.css';

type Status = 'draft' | ReturnType<typeof liveStateOf>;
const statusOf = (row: LiveTest): Status => (row.isPublished ? liveStateOf(row, Date.now()) : 'draft');
const STATUS_LABEL: Record<Status, string> = { draft: 'Draft', ...LIVE_STATE_LABEL };
const STATUS_TONE = { draft: 'neutral', scheduled: 'info', open: 'danger', running: 'warning', ended: 'success' } as const;

/** An ISO time as the datetime-local field wants it, in the admin's own time zone. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const COLUMNS: Column<LiveTest>[] = [
  {
    key: 'title',
    label: 'Live test',
    render: (row) => (
      <span className={styles.stack}>
        <Link href={`/mock-tests/live/${row._id}`} className={styles.link} target="_blank">
          {row.title}
        </Link>
        <span className={styles.secondary}>
          {row.test.title}
          {row.series && ` · ${row.number ? `${row.number.index} of ${row.number.total} in ` : ''}${row.series.title}`}
        </span>
      </span>
    ),
  },
  {
    key: 'startsAt',
    label: 'When',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.nowrap}>{formatDateTime(row.startsAt)}</span>
        <span className={styles.secondary}>{`Entry ${row.entryMinutes} min · ends ${new Date(row.endsAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`}</span>
      </span>
    ),
  },
  { key: 'access', label: 'Who', render: (row) => (row.isFree ? 'Free for all' : row.series ? 'Live series buyers' : 'Who can take the test') },
  { key: 'registered', label: 'Reminders', render: (row) => row.registeredCount ?? 0 },
  {
    key: 'attempts',
    label: 'Took it',
    render: (row) =>
      row.attemptCount ? (
        <Link href={`/admin/mock-tests/${row.test._id}/attempts`} className={styles.link}>
          {row.attemptCount}
        </Link>
      ) : (
        0
      ),
  },
  { key: 'status', label: 'Status', render: (row) => <Badge tone={STATUS_TONE[statusOf(row)]}>{STATUS_LABEL[statusOf(row)]}</Badge> },
];

const fieldsFor = (tests: MockTestSummary[], series: LiveSeries[]): FieldSchema[] => [
  { key: 'title', label: 'Title (e.g. "All-Kerala UGC NET Economics Live Mock #1")', type: 'text', required: true },
  {
    key: 'seriesId',
    label: 'Part of a live test series (shown in its schedule and overall rank)',
    type: 'select',
    options: [{ value: 'none', label: 'None (a one-off)' }, ...series.map((s) => ({ value: s._id, label: `${s.title}${s.isPublished ? '' : ' (draft)'}` }))],
  },
  {
    key: 'testId',
    label: 'Mock test to hold live (a fresh, unpublished test keeps its answers private until the live test)',
    type: 'select',
    required: true,
    options: tests.filter((t) => t.questionCount > 0).map((t) => ({ value: t._id, label: `${t.title}${t.isPublished ? '' : ' (draft)'} · ${t.questionCount} Qs` })),
  },
  { key: 'startsAt', label: 'Starts at (your local time)', type: 'datetime-local', required: true },
  { key: 'entryMinutes', label: 'Entry closes this many minutes after the start', type: 'number', required: true },
  {
    key: 'access',
    label: 'Who can join',
    type: 'select',
    required: true,
    options: [
      { value: 'free', label: 'Free for every signed-in student' },
      { value: 'series', label: 'Only buyers of its live series (a one-off: whoever can take the test)' },
    ],
  },
  { key: 'isPublished', label: 'Published (shown on the mock tests page)', type: 'toggle' },
];

const formValues = (row: LiveTest | null): Partial<FormValues> =>
  row
    ? {
        title: row.title,
        seriesId: row.series?._id ?? 'none',
        testId: row.test._id,
        startsAt: toLocalInput(row.startsAt),
        entryMinutes: row.entryMinutes,
        access: row.isFree ? 'free' : 'series',
        isPublished: row.isPublished,
      }
    : { seriesId: 'none', entryMinutes: 15, access: 'free', isPublished: false };

const toInput = (values: FormValues): LiveTestInput => ({
  title: String(values.title ?? ''),
  testId: String(values.testId ?? ''),
  // The browser reads the field in the admin's time zone; the server stores the moment.
  startsAt: new Date(String(values.startsAt)).toISOString(),
  entryMinutes: Math.max(1, Math.round(Number(values.entryMinutes) || 15)),
  isFree: values.access !== 'series',
  isPublished: Boolean(values.isPublished),
  liveSeriesId: values.seriesId && values.seriesId !== 'none' ? String(values.seriesId) : null,
});

// Admin list of live mock tests: a test held at a set time, like the real exam.
export default function LiveTestsAdminView() {
  const liveQuery = useLiveTests();
  const testsQuery = useMockTests();
  const seriesQuery = useLiveSeriesList();
  const [bulk, setBulk] = useState(false);
  const createLive = useCreateLiveTest();
  const updateLive = useUpdateLiveTest();
  const deleteLive = useDeleteLiveTest();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[liveQuery, testsQuery, seriesQuery]}>
      {(lives, tests, series) => (
        <>
          <p className={styles.intro}>
            Hold a mock test live, like the real exam: everyone starts at the set time and finishes together, entry closes a few minutes after the start.
            Students see their score and answers when they submit; ranks and the rank list open for everyone at the end. While it&apos;s scheduled, the test can&apos;t be taken for practice. Students can tap
            &ldquo;Remind me&rdquo; and get an email before it starts (once email is set up).
            {' '}
            To sell a run of live tests as one product, add a{' '}
            <Link href="/admin/live-series" className={styles.link}>
              live test series
            </Link>{' '}
            first.
          </p>
          {series.length > 0 && (
            <div className={styles.toolbar}>
              <Button variant="secondary" onClick={() => setBulk(true)}>
                Schedule several for a live series
              </Button>
            </div>
          )}
          {bulk && <BulkSchedule series={series} tests={tests} lives={lives} onClose={() => setBulk(false)} />}
          <CrudCollection
            noun="Live mock test"
            rows={lives}
            columns={COLUMNS}
            fields={fieldsFor(tests, series)}
            formValues={formValues}
            searchKeys={['title']}
            searchText={(row) => `${row.test.title} ${row.series?.title ?? ''}`}
            filters={[
              {
                id: 'status',
                label: 'Any status',
                options: (['draft', 'scheduled', 'open', 'running', 'ended'] as const).map((s) => ({ value: s, label: STATUS_LABEL[s] })),
                test: (row, v) => statusOf(row) === v,
              },
              {
                id: 'series',
                label: 'Any series',
                options: optionsFrom(
                  lives.filter((l) => l.series),
                  (l) => ({ value: l.series!._id, label: l.series!.title })
                ),
                test: (row, v) => row.series?._id === v,
              },
              {
                id: 'test',
                label: 'Any test',
                options: optionsFrom(lives, (l) => ({ value: l.test._id, label: l.test.title })),
                test: (row, v) => row.test._id === v,
              },
            ]}
            searchPlaceholder="Search live tests…"
            emptyLabel="No live mock tests yet. Schedule one to run a test for everyone at the same time."
            onCreate={(values) => createLive.mutateAsync(toInput(values))}
            onUpdate={(id, values) => updateLive.mutateAsync({ id, input: toInput(values) })}
            onDelete={(id) => deleteLive.mutateAsync(id)}
            onDeleted={undoDelete}
            deleteText={{
              label: 'Delete',
              title: 'Delete this live mock test?',
              message: 'It goes to the Bin for 7 days with its reminders. Students who took it keep their results.',
              confirm: 'Delete',
            }}
          />
        </>
      )}
    </QueryState>
  );
}
