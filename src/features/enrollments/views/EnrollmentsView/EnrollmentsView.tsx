'use client';

import { useCourses, type Course } from '@/features/courses';
import { useCreateEnrollment, useDeleteEnrollment, useEnrollments, useUpdateEnrollment } from '@/features/enrollments/queries/enrollments';
import { useStudents, type Student } from '@/features/people';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { dateFilter, optionsFrom, type ListFilter } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import type { Enrollment, EnrollmentInput } from '@/features/enrollments/types';

const COLUMNS: Column<Enrollment>[] = [
  {
    key: 'student',
    label: 'Student',
    render: (row) => (
      <PersonCell imageUrl={row.student && (row.student.imageUrl || assets.default_avatar)} name={row.student?.name ?? 'Unknown student'} />
    ),
  },
  { key: 'course', label: 'Course', render: (row) => row.course?.courseTitle ?? 'Unknown course' },
  { key: 'enrolledAt', label: 'Enrolled', render: (row) => formatDate(row.enrolledAt) },
];

const fieldsFor = (students: Student[], courses: Course[]): FieldSchema[] => [
  { key: 'studentId', label: 'Student', type: 'select', required: true, options: students.map((s) => ({ value: s._id, label: s.name })) },
  { key: 'courseId', label: 'Course', type: 'select', required: true, options: courses.map((c) => ({ value: c._id, label: c.courseTitle })) },
];

const toInput = (values: FormValues): EnrollmentInput => ({ studentId: String(values.studentId), courseId: String(values.courseId) });

const filtersFor = (enrollments: Enrollment[]): ListFilter<Enrollment>[] => [
  {
    id: 'course',
    label: 'All courses',
    options: optionsFrom(enrollments, (row) => ({ value: row.courseId, label: row.course?.courseTitle ?? 'Unknown course' })),
    test: (row, v) => row.courseId === v,
  },
  {
    id: 'payment',
    label: 'Any payment',
    options: [
      { value: 'paid', label: 'Paid' },
      { value: 'pending', label: 'Pending' },
      { value: 'refunded', label: 'Refunded' },
      { value: 'failed', label: 'Failed' },
      { value: 'none', label: 'No payment (added by hand)' },
    ],
    test: (row, v) => (v === 'none' ? !row.paymentStatus : row.paymentStatus === v),
  },
  dateFilter((row) => row.enrolledAt, 'Enrolled any time'),
];

export default function EnrollmentsView() {
  const enrollmentsQuery = useEnrollments();
  const studentsQuery = useStudents();
  const coursesQuery = useCourses();
  const createEnrollment = useCreateEnrollment();
  const updateEnrollment = useUpdateEnrollment();
  const deleteEnrollment = useDeleteEnrollment();

  return (
    <QueryState queries={[enrollmentsQuery, studentsQuery, coursesQuery]}>
      {(enrollments, students, courses) => (
        <CrudCollection
          noun="Enrollment"
          rows={enrollments}
          columns={COLUMNS}
          fields={fieldsFor(students, courses)}
          searchText={(row) => `${row.student?.name ?? ''} ${row.course?.courseTitle ?? ''}`}
          filters={filtersFor(enrollments)}
          searchPlaceholder="Search student or course…"
          emptyLabel="No enrollments yet."
          onCreate={(values) => createEnrollment.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateEnrollment.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteEnrollment.mutateAsync(id)}
          messages={{ created: 'Student enrolled' }}
        />
      )}
    </QueryState>
  );
}
