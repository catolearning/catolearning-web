'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCreateMockTest, useDeleteMockTest, useMockTests, useUpdateMockTest } from '@/features/tests/queries/mockTests';
import { newSection } from '@/features/tests/lib/sections';
import type { MockTestInput, MockTestSummary } from '@/features/tests/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import { formatDurationShort } from '@/shared/lib/format';
import styles from './MockTestsAdminView.module.css';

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
  { key: 'questions', label: 'Questions', render: (row) => `${row.questionCount} in ${row.sections.length} section(s)` },
  { key: 'marks', label: 'Marks', render: (row) => row.totalMarks },
  { key: 'duration', label: 'Duration', render: (row) => formatDurationShort(row.durationMinutes) },
  { key: 'attempts', label: 'Attempts', render: (row) => row.attemptCount ?? 0 },
  { key: 'status', label: 'Status', render: (row) => <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge> },
];

const toInput = (values: FormValues): MockTestInput => ({
  title: String(values.title),
  durationMinutes: Math.round(Number(values.durationMinutes)) || 1,
  description: String(values.description ?? ''),
  instructions: String(values.instructions ?? ''),
});

export default function MockTestsAdminView() {
  const router = useRouter();
  const testsQuery = useMockTests();
  const createTest = useCreateMockTest();
  const updateTest = useUpdateMockTest();
  const deleteTest = useDeleteMockTest();

  return (
    <QueryState queries={[testsQuery]}>
      {(tests) => (
        <CrudCollection
          noun="Mock Test"
          rows={tests}
          columns={COLUMNS}
          fields={FIELDS}
          searchKeys={['title']}
          emptyLabel="No mock tests yet. Create one, then add its questions."
          // A new test opens straight in the editor, with one section to fill.
          onCreate={async (values) => {
            const test = await createTest.mutateAsync({ ...toInput(values), sections: [newSection('Paper 1')] });
            router.push(`/admin/mock-tests/${test._id}`);
          }}
          onUpdate={(id, values) => updateTest.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteTest.mutateAsync(id)}
        />
      )}
    </QueryState>
  );
}
