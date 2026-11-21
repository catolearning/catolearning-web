'use client';

import { hasEnded, useCourses, type ListedCourse } from '@/features/courses';
import { fromDay, toDay } from '@/features/marketing';
import { useCreateEnrollment, useDeleteEnrollment, useEnrollmentsPage, useUpdateEnrollment } from '@/features/enrollments/queries/enrollments';
import { phonesToText, readablePhone, studentLookup } from '@/features/people';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { DATE_OPTIONS } from '@/shared/data-table/FilterBar';
import { useRemoteList, type RemoteFilter } from '@/shared/data-table/Pagination';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import type { Enrollment, EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { useTestSeriesList, type TestSeries } from '@/features/tests';

// Test series are picked in the course list; their value is "series:<id>".
const SERIES = 'series:';
const productOf = (row: Enrollment) =>
  row.kind === 'testSeries'
    ? { value: `${SERIES}${row.testSeriesId}`, label: `${row.testSeries?.title ?? 'Deleted test series'} (test series)` }
    : { value: row.courseId, label: row.course?.courseTitle ?? 'Unknown course' };

const METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'netbanking', label: 'Netbanking' },
];

const COLUMNS: Column<Enrollment>[] = [
  {
    key: 'student',
    label: 'Student',
    render: (row) => (
      <PersonCell imageUrl={row.student && (row.student.imageUrl || assets.default_avatar)} name={row.student?.name ?? 'Unknown student'} />
    ),
  },
  { key: 'course', label: 'Course or test series', render: (row) => productOf(row).label },
  {
    key: 'payment',
    label: 'Paid',
    render: (row) =>
      row.payment ? (row.payment.amount ? formatCurrency(row.payment.amount) : 'Free') : row.paymentStatus === 'paid' ? 'With a bundle' : row.paymentStatus ?? 'No payment',
  },
  { key: 'enrolledAt', label: 'Enrolled', render: (row) => formatDate(row.enrolledAt) },
  {
    key: 'expiresAt',
    label: 'Access until',
    render: (row) => (row.kind === 'testSeries' || !row.expiresAt ? 'No end date' : `${hasEnded(row.expiresAt) ? 'Ended ' : ''}${formatDate(row.expiresAt)}`),
  },
];

const fieldsFor = (courses: ListedCourse[], series: TestSeries[]): FieldSchema[] => [
  // Searched on the server as they type, so the form never loads every student.
  { key: 'studentId', label: 'Student', type: 'lookup', required: true, lookup: studentLookup },
  {
    key: 'product',
    label: 'Course or test series',
    type: 'select',
    required: true,
    options: [
      ...courses.map((c) => ({ value: c._id, label: c.courseTitle })),
      ...series.map((s) => ({ value: `${SERIES}${s._id}`, label: `${s.title} (test series)` })),
    ],
  },
  { key: 'amount', label: 'Amount paid in ₹ (0 for a free place; recorded as a paid payment)', type: 'number', required: true },
  { key: 'method', label: 'Paid by', type: 'select', required: true, options: METHOD_OPTIONS },
  // Courses only. Blank on a new enrollment follows the course's validity; blank on an edit means no end date.
  { key: 'expiresAt', label: 'Access until (courses only; leave blank on a new enrollment to use the course’s validity)', type: 'date' },
  // The student's numbers (they're the student's, so Students shows the same ones).
  { key: 'phone', label: 'Student’s phone (their main number, used for WhatsApp updates)', type: 'text' },
  {
    key: 'otherPhones',
    label: 'Student’s other phone numbers (one per line; say whose, e.g. “Mother: 98470 12345”). On a new enrollment they’re added to the student’s own.',
    type: 'textarea',
  },
];

// Editing shows the student's numbers as they are (they come with the row); a new enrollment starts them
// blank (what's typed is added).
const formValues = (row: Enrollment | null): Partial<FormValues> =>
  row
    ? {
        studentId: row.studentId,
        product: productOf(row).value,
        amount: row.payment?.amount ?? 0,
        method: row.payment?.method ?? 'upi',
        expiresAt: toDay(row.expiresAt),
        phone: readablePhone(row.studentPhones.phone),
        otherPhones: phonesToText(row.studentPhones.otherPhones),
      }
    : { amount: 0, method: 'upi', expiresAt: '', phone: '', otherPhones: '' };

// The end date is sent only when the admin set or changed it, so saving other edits never moves it.
function toInput(values: FormValues, row?: Enrollment): EnrollmentInput {
  const product = String(values.product);
  const isSeries = product.startsWith(SERIES);
  const day = String(values.expiresAt ?? '');
  const changed = row ? day !== toDay(row.expiresAt) : day !== '';
  return {
    studentId: String(values.studentId),
    ...(isSeries ? { testSeriesId: product.slice(SERIES.length) } : { courseId: product }),
    amount: Math.max(0, Number(values.amount) || 0),
    method: values.method as PaymentMethod,
    ...(!isSeries && changed && { expiresAt: fromDay(day, true) }),
    // An edit always sends them (they replace the student's); a new enrollment only what was typed.
    ...((row || String(values.phone ?? '').trim()) && { phone: String(values.phone ?? '') }),
    ...((row || String(values.otherPhones ?? '').trim()) && { otherPhones: String(values.otherPhones ?? '') }),
  };
}

// Applied by the server (src/server/adminEnrollments.ts listEnrollmentsPage), which pages through them all.
const filtersFor = (courses: ListedCourse[], series: TestSeries[]): RemoteFilter[] => [
  {
    id: 'course',
    label: 'All courses and series',
    options: [...courses.map((c) => ({ value: c._id, label: c.courseTitle })), ...series.map((s) => ({ value: `${SERIES}${s._id}`, label: `${s.title} (test series)` }))],
  },
  {
    id: 'kind',
    label: 'Courses and series',
    options: [
      { value: 'course', label: 'Courses' },
      { value: 'testSeries', label: 'Test series' },
    ],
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
  },
  { id: 'date', label: 'Enrolled any time', options: DATE_OPTIONS },
];

export default function EnrollmentsView() {
  const coursesQuery = useCourses();
  const seriesQuery = useTestSeriesList();
  const list = useRemoteList(filtersFor(coursesQuery.data ?? [], seriesQuery.data ?? []));
  const pageQuery = useEnrollmentsPage(list.params);
  const createEnrollment = useCreateEnrollment();
  const updateEnrollment = useUpdateEnrollment();
  const deleteEnrollment = useDeleteEnrollment();

  return (
    <QueryState queries={[pageQuery, coursesQuery, seriesQuery]}>
      {(page, courses, series) => (
        <CrudCollection
          noun="Enrollment"
          rows={page.rows}
          remote={{ list, total: page.total, all: page.all, isFetching: pageQuery.isPlaceholderData }}
          columns={COLUMNS}
          fields={fieldsFor(courses, series)}
          formValues={formValues}
          searchPlaceholder="Search student, phone, course or series…"
          emptyLabel="No enrollments yet."
          onCreate={(values) => createEnrollment.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateEnrollment.mutateAsync({ id, input: toInput(values, page.rows.find((e) => e._id === id)) })}
          onDelete={(id) => deleteEnrollment.mutateAsync(id)}
          deleteText={{
            label: 'Remove',
            title: 'Remove this enrollment?',
            message: 'The student loses access. Its payment is marked refunded (a free one is deleted), so the payment records match.',
            confirm: 'Remove',
          }}
          messages={{ created: 'Student enrolled' }}
        />
      )}
    </QueryState>
  );
}
