'use client';

import { useBundles, useCourses, type Bundle, type Course } from '@/features/courses';
import { useCreatePayment, useDeletePayment, usePayments, useUpdatePayment } from '@/features/enrollments/queries/payments';
import { useStudents, type Student } from '@/features/people';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PaymentStatusBadge from '@/features/enrollments/components/PaymentStatusBadge';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { dateFilter, optionsFrom, type ListFilter } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import type { Payment, PaymentInput, PaymentMethod, PaymentStatus } from '@/features/enrollments/types';
import styles from './PaymentsView.module.css';

const STATUS_OPTIONS: { value: PaymentStatus; label: string }[] = [
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Pending' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'failed', label: 'Failed' },
];

const METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'netbanking', label: 'Netbanking' },
];

const COLUMNS: Column<Payment>[] = [
  { key: 'student', label: 'Student', render: (row) => row.student?.name ?? 'Unknown student' },
  // What the payer typed into Razorpay's checkout (only for online payments).
  {
    key: 'payer',
    label: 'Payer',
    render: (row) =>
      row.payerContact || row.payerEmail ? (
        <span className={styles.stack}>
          {row.payerContact && <span className={styles.nowrap}>{row.payerContact}</span>}
          {row.payerEmail && <span className={styles.secondary}>{row.payerEmail}</span>}
        </span>
      ) : (
        <span className={styles.secondary}>—</span>
      ),
  },
  {
    key: 'course',
    label: 'Course',
    render: (row) => (row.bundleId ? `${row.bundle?.title ?? 'Deleted bundle'} (bundle)` : (row.course?.courseTitle ?? 'Unknown course')),
  },
  {
    key: 'amount',
    label: 'Amount',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.nowrap}>{formatCurrency(row.amount)}</span>
        {row.couponCode && <span className={styles.secondary}>{`${row.couponCode} (was ${formatCurrency(row.listPrice ?? row.amount)})`}</span>}
      </span>
    ),
  },
  { key: 'status', label: 'Status', render: (row) => <PaymentStatusBadge status={row.status} /> },
  {
    key: 'method',
    label: 'Method',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.uppercase}>{row.method}</span>
        {row.paymentDetail && <span className={styles.secondary}>{row.paymentDetail}</span>}
        {row.razorpayPaymentId && <span className={styles.secondary}>{row.razorpayPaymentId}</span>}
      </span>
    ),
  },
  { key: 'createdAt', label: 'Date', render: (row) => formatDate(row.createdAt) },
];

const productOf = (row: Payment) =>
  row.bundleId ? { value: `${BUNDLE}${row.bundleId}`, label: `${row.bundle?.title ?? 'Deleted bundle'} (bundle)` } : { value: row.courseId, label: row.course?.courseTitle ?? 'Unknown course' };

const filtersFor = (payments: Payment[]): ListFilter<Payment>[] => [
  { id: 'status', label: 'Any status', options: STATUS_OPTIONS, test: (row, v) => row.status === v },
  { id: 'course', label: 'All courses', options: optionsFrom(payments, productOf), test: (row, v) => productOf(row).value === v },
  { id: 'method', label: 'Any method', options: METHOD_OPTIONS, test: (row, v) => row.method === v },
  {
    id: 'coupon',
    label: 'With or without coupon',
    options: [{ value: 'yes', label: 'Used a coupon' }, { value: 'no', label: 'No coupon' }, ...optionsFrom(payments, (row) => row.couponCode)],
    test: (row, v) => (v === 'yes' ? Boolean(row.couponCode) : v === 'no' ? !row.couponCode : row.couponCode === v),
  },
  dateFilter((row) => row.createdAt),
];

const searchText = (row: Payment) =>
  [row.student?.name, row.payerContact, row.payerEmail, productOf(row).label, row.couponCode, row.razorpayPaymentId, row.paymentDetail, row.amount].join(' ');

// A bundle is picked in the same list; its value is "bundle:<id>".
const BUNDLE = 'bundle:';

const fieldsFor = (students: Student[], courses: Course[], bundles: Bundle[]): FieldSchema[] => [
  { key: 'studentId', label: 'Student', type: 'select', required: true, options: students.map((s) => ({ value: s._id, label: s.name })) },
  {
    key: 'courseId',
    label: 'Course or bundle (a paid bundle enrolls the student in each of its courses)',
    type: 'select',
    required: true,
    options: [...courses.map((c) => ({ value: c._id, label: c.courseTitle })), ...bundles.map((b) => ({ value: `${BUNDLE}${b._id}`, label: `${b.title} (bundle)` }))],
  },
  { key: 'amount', label: 'Amount', type: 'number', required: true },
  { key: 'status', label: 'Status', type: 'select', required: true, options: STATUS_OPTIONS },
  { key: 'method', label: 'Method', type: 'select', required: true, options: METHOD_OPTIONS },
];

const toInput = (values: FormValues): PaymentInput => ({
  studentId: String(values.studentId),
  ...(String(values.courseId).startsWith(BUNDLE) ? { bundleId: String(values.courseId).slice(BUNDLE.length) } : { courseId: String(values.courseId) }),
  amount: Number(values.amount),
  status: values.status as PaymentStatus,
  method: values.method as PaymentMethod,
});

export default function PaymentsView() {
  const paymentsQuery = usePayments();
  const studentsQuery = useStudents();
  const coursesQuery = useCourses();
  const bundlesQuery = useBundles();
  const createPayment = useCreatePayment();
  const updatePayment = useUpdatePayment();
  const deletePayment = useDeletePayment();

  return (
    <QueryState queries={[paymentsQuery, studentsQuery, coursesQuery, bundlesQuery]}>
      {(payments, students, courses, bundles) => (
        <CrudCollection
          noun="Payment"
          rows={payments}
          columns={COLUMNS}
          fields={fieldsFor(students, courses, bundles)}
          formValues={(p) => (p ? { courseId: p.bundleId ? `${BUNDLE}${p.bundleId}` : p.courseId } : {})}
          searchText={searchText}
          filters={filtersFor(payments)}
          searchPlaceholder="Search student, phone, email, course, payment id…"
          emptyLabel="No payments yet."
          onCreate={(values) => createPayment.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updatePayment.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deletePayment.mutateAsync(id)}
          messages={{ created: 'Payment recorded' }}
        />
      )}
    </QueryState>
  );
}
