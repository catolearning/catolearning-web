'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCreateMockTest, useDeleteMockTest, useMockTests, useUpdateMockTest } from '@/features/tests/queries/mockTests';
import { newSection } from '@/features/tests/lib/sections';
import type { MockTestInput, MockTestSummary } from '@/features/tests/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { dateFilter, optionsFrom, type ListFilter } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import DuplicateMockTestButton from '@/features/tests/components/DuplicateMockTestButton';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import { formatDurationShort } from '@/shared/lib/format';
import styles from './MockTestsAdminView.module.css';
import { useUndoDelete } from '@/features/bin';

// Publishing lives in the editor, where the admin can see the questions.
const FIELDS: FieldSchema[] = [
  { key: 'title', label: 'Title', type: 'text', required: true },
  { key: 'durationMinutes', label: 'Duration (minutes)', type: 'number', required: true },
  { key: 'description', label: 'Short description', type: 'textarea' },
  { key: 'instructions', label: 'Instructions shown before the test starts', type: 'textarea' },
];

const COLUMNS: Column<MockTestSummary>[] = [
  {
    key: 'title',
    label: 'Test',
    render: (row) => (
      <Link href={`/admin/mock-tests/${row._id}`} className={styles.title}>
        {row.title}
      </Link>
    ),
  },
  { key: 'exam', label: 'Exam', render: (row) => row.exam || '—' },
  { key: 'questions', label: 'Questions', render: (row) => `${row.questionCount} in ${row.sections.length} section(s)` },
  { key: 'marks', label: 'Marks', render: (row) => row.totalMarks },
  { key: 'duration', label: 'Duration', render: (row) => formatDurationShort(row.durationMinutes) },
  {
    key: 'attempts',
    label: 'Attempts',
    render: (row) =>
      row.attemptCount ? (
        <Link href={`/admin/mock-tests/${row._id}/attempts`} className={styles.title}>
          {row.attemptCount} · view
        </Link>
      ) : (
        0
      ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row) => (
      <span className={styles.statuses}>
        <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge>
        {row.review?.status === 'submitted' && <Badge tone="warning">Waiting for review</Badge>}
        {/* An educator's proposed changes to this published test, in their private copy. */}
        {row.revision?.status === 'submitted' && (
          <Link href={`/admin/mock-tests/${row.revision._id}`} className={styles.changes}>
            Changes to review →
          </Link>
        )}
        {row.review?.status === 'returned' && <Badge tone="neutral">Sent back</Badge>}
      </span>
    ),
  },
  { key: 'duplicate', label: 'Copy', render: (row) => <DuplicateMockTestButton testId={row._id} /> },
];

const toInput = (values: FormValues): MockTestInput => ({
  title: String(values.title),
  durationMinutes: Math.round(Number(values.durationMinutes)) || 1,
  description: String(values.description ?? ''),
  instructions: String(values.instructions ?? ''),
});

// A draft an educator submitted, or their proposed changes to a published test.
const waiting = (test: MockTestSummary) => test.review?.status === 'submitted' || test.revision?.status === 'submitted';

const filtersFor = (tests: MockTestSummary[]): ListFilter<MockTestSummary>[] => [
  {
    id: 'review',
    label: 'Any review',
    options: [
      { value: 'waiting', label: `Waiting for review (${tests.filter(waiting).length})` },
      { value: 'educator', label: 'Written by an educator' },
    ],
    test: (row, v) => (v === 'waiting' ? waiting(row) : Boolean(row.educator)),
  },
  {
    id: 'exam',
    label: 'Any exam',
    options: optionsFrom(
      tests.filter((t) => t.exam),
      (t) => ({ value: t.exam, label: t.exam })
    ),
    test: (row, v) => row.exam === v,
  },
  ...TEST_FILTERS,
];

const TEST_FILTERS: ListFilter<MockTestSummary>[] = [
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
    id: 'attempts',
    label: 'Any attempts',
    options: [
      { value: 'yes', label: 'Taken by students' },
      { value: 'no', label: 'Not taken yet' },
    ],
    test: (row, v) => (v === 'yes' ? (row.attemptCount ?? 0) > 0 : !row.attemptCount),
  },
  dateFilter((row) => row.createdAt, 'Created any time'),
];

export default function MockTestsAdminView() {
  const router = useRouter();
  const testsQuery = useMockTests();
  const createTest = useCreateMockTest();
  const updateTest = useUpdateMockTest();
  const deleteTest = useDeleteMockTest();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[testsQuery]}>
      {(tests) => (
        <CrudCollection
          noun="Mock Test"
          rows={tests}
          columns={COLUMNS}
          fields={FIELDS}
          searchKeys={['title', 'slug', 'exam']}
          filters={filtersFor(tests)}
          searchPlaceholder="Search tests…"
          emptyLabel="No mock tests yet. Create one, then add its questions."
          // A new test opens straight in the editor, with one section to fill.
          onCreate={async (values) => {
            const test = await createTest.mutateAsync({ ...toInput(values), sections: [newSection('Paper 1')] });
            router.push(`/admin/mock-tests/${test._id}`);
          }}
          onUpdate={(id, values) => updateTest.mutateAsync({ id, input: toInput(values) })}
          // A test with attempts goes only after a warning naming how many results go with it.
          onDelete={(id) => deleteTest.mutateAsync({ id, force: Boolean(tests.find((t) => t._id === id)?.attemptCount) })}
          onDeleted={undoDelete}
          deleteText={(row) =>
            row.attemptCount
              ? {
                  label: 'Delete',
                  title: 'Delete this test and its results?',
                  message: `${row.attemptCount} attempt${row.attemptCount === 1 ? ' has' : 's have'} been made on "${row.title}". Deleting it removes those students' scores, answer reviews and the leaderboard along with it. It stays in the Bin for 7 days, where you can restore it with everything. To keep it live instead, unpublish it.`,
                  confirm: 'Delete anyway',
                }
              : { label: 'Delete', title: 'Delete this test?', message: 'It moves to the Bin with its questions, where you can restore it for 7 days.', confirm: 'Delete' }
          }
        />
      )}
    </QueryState>
  );
}
