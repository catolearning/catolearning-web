'use client';

import { useCreateStudent, useDeleteStudent, useStudents, useUpdateStudent } from '@/features/people/queries/students';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import type { Student, StudentInput } from '@/features/people/types';

const FIELDS: FieldSchema[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'imageUrl', label: 'Avatar URL', type: 'text' },
];

const COLUMNS: Column<Student>[] = [
  { key: 'name', label: 'Student', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.profile_img} name={row.name} /> },
  { key: 'email', label: 'Email' },
  { key: 'joinedAt', label: 'Joined', render: (row) => formatDate(row.joinedAt) },
  { key: 'enrollments', label: 'Enrollments', render: (row) => row.enrollmentCount },
];

// Avatar falls back to the default profile image.
const toInput = (values: FormValues): StudentInput => ({
  name: String(values.name),
  email: String(values.email),
  imageUrl: String(values.imageUrl || assets.profile_img),
});

export default function StudentsView() {
  const studentsQuery = useStudents();
  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();
  const deleteStudent = useDeleteStudent();

  return (
    <QueryState queries={[studentsQuery]}>
      {(students) => (
        <CrudCollection
          noun="Student"
          rows={students}
          columns={COLUMNS}
          fields={FIELDS}
          searchKeys={['name', 'email']}
          emptyLabel="No students yet."
          onCreate={(values) => createStudent.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateStudent.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteStudent.mutateAsync(id)}
        />
      )}
    </QueryState>
  );
}
