'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUndoDelete } from '@/features/bin';
import { useCreateTestSeries, useDeleteTestSeries, useSaveTestSeriesOrder, useTestSeriesList, useUpdateTestSeries } from '@/features/tests/queries/mockTests';
import OrderButton from '@/shared/data-table/OrderButton';
import { seriesItems, seriesPrice } from '@/features/tests/lib/series';
import type { TestSeries, TestSeriesInput } from '@/features/tests/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatCurrency } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './TestSeriesAdminView.module.css';

const COLUMNS: Column<TestSeries>[] = [
  {
    key: 'title',
    label: 'Series',
    render: (row) => (
      <span className={styles.stack}>
        <Link href={`/admin/test-series/${row._id}`} className={styles.link}>
          {row.title}
        </Link>
        <span className={styles.secondary}>{row.content.map((s) => s.title).join(' · ') || 'No sections yet'}</span>
      </span>
    ),
  },
  { key: 'exam', label: 'Exam', render: (row) => row.exam || '—' },
  {
    key: 'tests',
    label: 'Tests',
    render: (row) => {
      const items = seriesItems(row.content);
      const free = items.filter((i) => i.isPreviewFree).length;
      return `${new Set(items.map((i) => i.testId)).size}${free ? ` (${free} free)` : ''}`;
    },
  },
  {
    key: 'price',
    label: 'Price',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.nowrap}>{formatCurrency(seriesPrice(row))}</span>
        {row.discount > 0 && <span className={styles.secondary}>{`${formatCurrency(row.price)} less ${row.discount}%`}</span>}
      </span>
    ),
  },
  { key: 'isPublished', label: 'Status', render: (row) => <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge> },
];

// The quick fields; sections, tests, thumbnail and description are in the series editor.
const FIELDS: FieldSchema[] = [
  { key: 'title', label: 'Title (e.g. "UGC NET Economics Paper 2 – Test Series")', type: 'text', required: true },
  { key: 'exam', label: 'Exam (groups it on the mock tests page, e.g. "UGC NET Economics")', type: 'text' },
  { key: 'price', label: 'Price in ₹', type: 'number', required: true },
];

const formValues = (s: TestSeries | null): Partial<FormValues> => (s ? { title: s.title, exam: s.exam, price: s.price } : { exam: '' });
const toInput = (values: FormValues): TestSeriesInput => ({ title: String(values.title ?? ''), exam: String(values.exam ?? ''), price: Number(values.price) });

// Admin list of test series: mock tests sold together like a course. A new one opens in its editor.
export default function TestSeriesAdminView() {
  const router = useRouter();
  const seriesQuery = useTestSeriesList();
  const createSeries = useCreateTestSeries();
  const updateSeries = useUpdateTestSeries();
  const deleteSeries = useDeleteTestSeries();
  const saveOrder = useSaveTestSeriesOrder();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[seriesQuery]}>
      {(series) => (
        <>
          <p className={styles.intro}>
            Sell mock tests like a course: sections such as Previous year papers, Model papers and Module-wise papers, each split into sub-sections. While a series is
            published, its tests are for its buyers (and students of the courses you include it with), except the ones you mark as free previews.
          </p>
          <CrudCollection
            noun="Test series"
            rows={series}
            actions={
              <OrderButton
                noun="test series"
                hint="This is the order on the Mock tests page (within each exam's tab; the exams follow their first series) and the home page (its first 6 paid ones)."
                items={series.map((s) => ({ id: s._id, title: s.title, imageUrl: s.thumbnail || undefined, note: [s.isPublished ? 'Published' : 'Draft', s.exam].filter(Boolean).join(' · ') }))}
                onSave={(ids) => saveOrder.mutateAsync(ids)}
              />
            }
            columns={COLUMNS}
            fields={FIELDS}
            formValues={formValues}
            searchKeys={['title', 'slug', 'exam']}
            searchText={(row) => [...row.content.map((s) => s.title), ...row.tests.map((t) => t.title)].join(' ')}
            filters={[
              {
                id: 'status',
                label: 'Published or draft',
                options: [
                  { value: 'published', label: 'Published' },
                  { value: 'draft', label: 'Draft' },
                ],
                test: (row, v) => row.isPublished === (v === 'published'),
              },
              {
                id: 'exam',
                label: 'Any exam',
                options: optionsFrom(
                  series.filter((s) => s.exam),
                  (s) => ({ value: s.exam, label: s.exam })
                ),
                test: (row, v) => row.exam === v,
              },
            ]}
            searchPlaceholder="Search series, section or test…"
            emptyLabel="No test series yet. Add one, then build its sections in the editor."
            onCreate={async (values) => {
              const created = await createSeries.mutateAsync(toInput(values));
              router.push(`/admin/test-series/${created._id}`);
            }}
            onUpdate={(id, values) => updateSeries.mutateAsync({ id, input: toInput(values) })}
            onDelete={(id) => deleteSeries.mutateAsync(id)}
            onDeleted={undoDelete}
            deleteText={{
              label: 'Delete',
              title: 'Delete this test series?',
              message: 'It goes to the Bin for 7 days. Its tests become free again until it’s restored, and its buyers keep their payment records.',
              confirm: 'Delete',
            }}
          />
        </>
      )}
    </QueryState>
  );
}
