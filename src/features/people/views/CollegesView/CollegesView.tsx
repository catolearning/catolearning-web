'use client';

import Link from 'next/link';
import { useUndoDelete } from '@/features/bin';
import CollegeShare from '@/features/people/components/CollegeShare';
import { useColleges, useCreateCollege, useDeleteCollege, useUpdateCollege } from '@/features/people/queries/colleges';
import type { College, CollegeInput } from '@/features/people/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatDate } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './CollegesView.module.css';

const FIELDS: FieldSchema[] = [
  { key: 'name', label: 'College name', type: 'text', required: true },
  { key: 'place', label: 'Place (e.g. Kottayam)', type: 'text' },
  { key: 'code', label: 'Join code (leave empty to make one from the name)', type: 'text' },
  { key: 'isOpen', label: 'Link takes new students', type: 'toggle' },
];

const toInput = (values: FormValues): CollegeInput => ({
  name: String(values.name ?? ''),
  place: String(values.place ?? ''),
  code: String(values.code ?? '').trim(),
  isOpen: Boolean(values.isOpen),
});

const COLUMNS: Column<College>[] = [
  {
    key: 'name',
    label: 'College',
    render: (row) => (
      <span className={styles.name}>
        <Link href={`/admin/colleges/${row._id}`} className={styles.nameLink}>
          {row.name}
        </Link>
        {row.place && <span className={styles.place}>{row.place}</span>}
      </span>
    ),
  },
  { key: 'code', label: 'Join code', render: (row) => <code className={styles.code}>{row.code}</code> },
  {
    key: 'students',
    label: 'Students',
    render: (row) => (
      <Link href={`/admin/colleges/${row._id}`} className={styles.count}>
        {row.studentCount ? `${row.studentCount} ${row.studentCount === 1 ? 'student' : 'students'}` : 'Add students'}
      </Link>
    ),
  },
  { key: 'isOpen', label: 'Link', render: (row) => (row.isOpen ? <Badge tone="success">Open</Badge> : <Badge>Closed</Badge>) },
  { key: 'share', label: 'Share', render: (row) => <CollegeShare college={row} /> },
  { key: 'createdAt', label: 'Added', render: (row) => formatDate(row.createdAt) },
];

// Colleges group students in the admin panel. A college's page (its name or student count) adds students
// by picking or pasting emails; its join link (/join/<code>, or the QR code on a poster) lets students add
// themselves by signing in with Google. It gives no access.
export default function CollegesView() {
  const collegesQuery = useColleges();
  const createCollege = useCreateCollege();
  const updateCollege = useUpdateCollege();
  const deleteCollege = useDeleteCollege();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[collegesQuery]}>
      {(colleges) => (
        <CrudCollection
          noun="College"
          rows={colleges}
          columns={COLUMNS}
          fields={FIELDS}
          searchKeys={['name', 'place', 'code']}
          filters={[
            {
              id: 'open',
              label: 'All colleges',
              options: [
                { value: 'open', label: 'Link open' },
                { value: 'closed', label: 'Link closed' },
              ],
              test: (row, v) => (v === 'open' ? row.isOpen : !row.isOpen),
            },
            {
              id: 'students',
              label: 'Any number of students',
              options: [
                { value: 'yes', label: 'Has students' },
                { value: 'no', label: 'No students yet' },
              ],
              test: (row, v) => (v === 'yes' ? row.studentCount > 0 : row.studentCount === 0),
            },
          ]}
          searchPlaceholder="Search college, place or code…"
          emptyLabel="No colleges yet. Add one, then open it to add its students."
          formValues={(record) => (record ? { ...record } : { isOpen: true, code: '' })}
          onCreate={(values) => createCollege.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateCollege.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteCollege.mutateAsync(id)}
          onDeleted={undoDelete}
          deleteText={{
            label: 'Delete',
            title: 'Delete this college?',
            message: 'Its students stay, but are no longer grouped under it, and its link stops working. It moves to the Bin, where you can restore it for 7 days.',
            confirm: 'Delete',
          }}
        />
      )}
    </QueryState>
  );
}
