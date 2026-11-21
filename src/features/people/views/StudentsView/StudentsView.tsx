'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useColleges } from '@/features/people/queries/colleges';
import { useCreateStudent, useDeleteStudent, useStudentsPage, useUpdateStudent } from '@/features/people/queries/students';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { DATE_OPTIONS } from '@/shared/data-table/FilterBar';
import { useRemoteList, type RemoteFilter } from '@/shared/data-table/Pagination';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import { useImageUpload } from '@/features/media';
import { useAuth, ViewAsButton } from '@/features/auth';
import type { College, Student, StudentInput } from '@/features/people/types';
import styles from './StudentsView.module.css';
import { PHONE_FIELDS, phonesToText, readablePhone } from '@/features/people/lib/phones';

const NO_COLLEGE = 'none';

const fieldsFor = (upload: (file: File) => Promise<string>, colleges: College[]): FieldSchema[] => [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'imageUrl', label: 'Photo', type: 'image', upload },
  {
    key: 'collegeId',
    label: 'College',
    type: 'select',
    options: [{ value: '', label: 'No college' }, ...colleges.map((c) => ({ value: c._id, label: c.place ? `${c.name}, ${c.place}` : c.name }))],
  },
  ...PHONE_FIELDS,
];

// Full admins can open the site as a particular student (their courses, progress and results), read-only.
const VIEW_AS_COLUMN: Column<Student> = { key: 'viewAs', label: 'See as', sort: false, render: (row) => <ViewAsButton studentId={row._id} label="View as" /> };

const COLUMNS: Column<Student>[] = [
  { key: 'name', label: 'Student', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.default_avatar} name={row.name} /> },
  { key: 'email', label: 'Email' },
  { key: 'college', label: 'College', render: (row) => row.college?.name ?? '—' },
  { key: 'joinedAt', label: 'Joined', render: (row) => formatDate(row.joinedAt) },
  { key: 'enrollments', label: 'Enrollments', render: (row) => row.enrollmentCount },
];

// Applied by the server (src/app/api/students/route.ts), which pages through every student.
const filtersFor = (colleges: College[]): RemoteFilter[] => [
  {
    id: 'college',
    label: 'Any college',
    options: [{ value: NO_COLLEGE, label: 'No college' }, ...colleges.map((c) => ({ value: c._id, label: c.place ? `${c.name}, ${c.place}` : c.name }))],
  },
  {
    id: 'enrolled',
    label: 'All students',
    options: [
      { value: 'yes', label: 'Enrolled in a course' },
      { value: 'no', label: 'Not enrolled yet' },
    ],
  },
  { id: 'date', label: 'Joined any time', options: DATE_OPTIONS },
];

// No photo is saved as empty; the generic avatar is shown instead.
const toInput = (values: FormValues): StudentInput => ({
  name: String(values.name),
  email: String(values.email),
  imageUrl: values.imageUrl && values.imageUrl !== assets.default_avatar ? String(values.imageUrl) : '',
  collegeId: values.collegeId ? String(values.collegeId) : null,
  phone: String(values.phone ?? ''),
  otherPhones: String(values.otherPhones ?? ''),
});

// The Colleges page links here with ?college=<id> to show one college's students.
export default function StudentsView({ collegeId = null }: { collegeId?: string | null }) {
  const collegesQuery = useColleges();
  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();
  const deleteStudent = useDeleteStudent();
  // A limited admin's role (null for full admins): only full admins see the View as column.
  const { permissions } = useAuth();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;
  const [onlyCollege, setOnlyCollege] = useState(collegeId);
  const colleges = collegesQuery.data ?? [];
  const list = useRemoteList(filtersFor(colleges));
  // From the Colleges page (?college=<id>): that college's students, until another college is picked.
  const params = onlyCollege && !list.values.college ? { ...list.params, college: onlyCollege } : list.params;
  const pageQuery = useStudentsPage(params);

  const showAll = () => {
    setOnlyCollege(null);
    window.history.replaceState(null, '', window.location.pathname);
  };

  return (
    <QueryState queries={[pageQuery]}>
      {(page) => {
        const college = onlyCollege ? colleges.find((c) => c._id === onlyCollege) : undefined;
        return (
          <>
            {onlyCollege && (
              <p className={styles.only}>
                Showing students from <strong>{college?.name ?? 'one college'}</strong>.{' '}
                <button type="button" className={styles.showAll} onClick={showAll}>
                  Show every student
                </button>{' '}
                · <Link href="/admin/colleges">All colleges</Link>
              </p>
            )}
            <CrudCollection
              noun="Student"
              rows={page.rows}
              remote={{ list, total: page.total, all: page.all, isFetching: pageQuery.isPlaceholderData }}
              columns={permissions ? COLUMNS : [...COLUMNS, VIEW_AS_COLUMN]}
              fields={fieldsFor(upload, colleges)}
              searchPlaceholder="Search name, email, phone or college…"
              emptyLabel={onlyCollege ? 'No students from this college yet.' : 'No students yet.'}
              formValues={(record) =>
                record
                  ? {
                      name: record.name,
                      email: record.email,
                      imageUrl: record.imageUrl,
                      collegeId: record.college?._id ?? '',
                      phone: readablePhone(record.phone),
                      otherPhones: phonesToText(record.otherPhones),
                    }
                  : { collegeId: onlyCollege ?? '' }
              }
              onCreate={(values) => createStudent.mutateAsync(toInput(values))}
              onUpdate={(id, values) => updateStudent.mutateAsync({ id, input: toInput(values) })}
              onDelete={(id) => deleteStudent.mutateAsync(id)}
            />
          </>
        );
      }}
    </QueryState>
  );
}
