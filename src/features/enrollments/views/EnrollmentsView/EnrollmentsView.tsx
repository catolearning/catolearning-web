'use client';

import { useCourses } from '@/features/courses/queries/courses';
import { useCreateEnrollment, useDeleteEnrollment, useEnrollments, useUpdateEnrollment } from '@/features/enrollments/queries/enrollments';
import { useStudents } from '@/features/people/queries/students';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import type { Course } from '@/features/courses/types';
import type { Enrollment, EnrollmentInput } from '@/features/enrollments/types';
import type { Student } from '@/features/people/types';

const COLUMNS: Column<Enrollment>[] = [
  {
    key: 'student',
    label: 'Student',
    render: (row) => (
      <PersonCell imageUrl={row.student && (row.student.imageUrl || assets.profile_img)} name={row.student?.name ?? 'Unknown student'} />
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
