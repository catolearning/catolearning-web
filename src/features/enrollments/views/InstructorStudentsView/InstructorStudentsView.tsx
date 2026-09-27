'use client';

import { useScopedEducatorId } from '@/features/auth/useScopedEducator';
import { useEnrollments } from '@/features/enrollments/queries/enrollments';
import { formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import PersonCell from '@/shared/data-table/PersonCell';
import PaymentStatusBadge from '@/features/enrollments/components/PaymentStatusBadge';
import { assets } from '@/assets/assets';
import type { Enrollment } from '@/features/enrollments/types';

const COLUMNS: Column<Enrollment>[] = [
  {
    key: 'student',
    label: 'Student',
    render: (row) => (
      <PersonCell
        imageUrl={row.student?.imageUrl || assets.profile_img}
        name={row.student?.name ?? 'Unknown student'}
        alt={row.student?.name ?? 'Student'}
      />
    ),
  },
  { key: 'course', label: 'Course', render: (row) => row.course?.courseTitle ?? 'Unknown course' },
  { key: 'enrolledAt', label: 'Enrolled', render: (row) => formatDate(row.enrolledAt) },
  { key: 'payment', label: 'Payment', render: (row) => (row.paymentStatus ? <PaymentStatusBadge status={row.paymentStatus} /> : '—') },
];

// Read-only: an instructor can see who's enrolled in their courses, but
// student/enrollment/payment records themselves stay admin-managed.
export default function InstructorStudentsView() {
  const educatorId = useScopedEducatorId('instructor')!;
  const enrollmentsQuery = useEnrollments({ educatorId });

  return (
    <QueryState queries={[enrollmentsQuery]}>
      {(enrollments) => <CollectionTable columns={COLUMNS} rows={enrollments} emptyLabel="No students enrolled in your courses yet." />}
    </QueryState>
  );
}
