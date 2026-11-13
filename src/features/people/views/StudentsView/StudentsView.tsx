'use client';

import { useCreateStudent, useDeleteStudent, useStudents, useUpdateStudent } from '@/features/people/queries/students';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { dateFilter, type ListFilter } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import { useImageUpload } from '@/features/media';
import type { Student, StudentInput } from '@/features/people/types';

const fieldsFor = (upload: (file: File) => Promise<string>): FieldSchema[] => [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'imageUrl', label: 'Photo', type: 'image', upload },
];

const COLUMNS: Column<Student>[] = [
  { key: 'name', label: 'Student', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.default_avatar} name={row.name} /> },
  { key: 'email', label: 'Email' },
  { key: 'joinedAt', label: 'Joined', render: (row) => formatDate(row.joinedAt) },
  { key: 'enrollments', label: 'Enrollments', render: (row) => row.enrollmentCount },
];

const FILTERS: ListFilter<Student>[] = [
  {
    id: 'enrolled',
    label: 'All students',
    options: [
      { value: 'yes', label: 'Enrolled in a course' },
      { value: 'no', label: 'Not enrolled yet' },
    ],
    test: (row, v) => (v === 'yes' ? row.enrollmentCount > 0 : row.enrollmentCount === 0),
  },
  dateFilter((row) => row.joinedAt, 'Joined any time'),
];

// No photo is saved as empty; the generic avatar is shown instead.
const toInput = (values: FormValues): StudentInput => ({
  name: String(values.name),
  email: String(values.email),
  imageUrl: values.imageUrl && values.imageUrl !== assets.default_avatar ? String(values.imageUrl) : '',
});

export default function StudentsView() {
  const studentsQuery = useStudents();
  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();
  const deleteStudent = useDeleteStudent();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;

  return (
    <QueryState queries={[studentsQuery]}>
      {(students) => (
        <CrudCollection
          noun="Student"
          rows={students}
          columns={COLUMNS}
          fields={fieldsFor(upload)}
          searchKeys={['name', 'email']}
          filters={FILTERS}
          searchPlaceholder="Search name or email…"
          emptyLabel="No students yet."
          onCreate={(values) => createStudent.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateStudent.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteStudent.mutateAsync(id)}
        />
      )}
    </QueryState>
  );
}
