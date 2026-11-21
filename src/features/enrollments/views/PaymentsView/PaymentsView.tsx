'use client';

import { useBundles, useCourses, type Bundle, type ListedCourse } from '@/features/courses';
import { useState } from 'react';
import { useCreatePayment, useDeletePayment, usePaymentsPage, useUpdatePayment } from '@/features/enrollments/queries/payments';
import { studentLookup } from '@/features/people';
import { useLiveSeriesList, useTestSeriesList, type LiveSeries, type TestSeries } from '@/features/tests';
import { useStudyMaterials, type StudyMaterial } from '@/features/materials';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import PaymentStatusBadge from '@/features/enrollments/components/PaymentStatusBadge';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { DATE_OPTIONS } from '@/shared/data-table/FilterBar';
import { useRemoteList, type RemoteFilter } from '@/shared/data-table/Pagination';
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
    render: (row) => productOf(row).label,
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

function productOf(row: Payment) {
  if (row.bundleId) return { value: `${BUNDLE}${row.bundleId}`, label: `${row.bundle?.title ?? 'Deleted bundle'} (bundle)` };
  if (row.testSeriesId) return { value: `${SERIES}${row.testSeriesId}`, label: `${row.testSeries?.title ?? 'Deleted test series'} (test series)` };
  if (row.liveSeriesId) return { value: `${LIVE}${row.liveSeriesId}`, label: `${row.liveSeries?.title ?? 'Deleted live test series'} (live test series)` };
  if (row.studyMaterialId) return { value: `${MATERIAL}${row.studyMaterialId}`, label: `${row.studyMaterial?.title ?? 'Deleted study material'} (study material)` };
  return { value: row.courseId, label: row.course?.courseTitle ?? 'Unknown course' };
}

// Applied by the server (src/app/api/payments/route.ts), which pages through every payment.
const filtersFor = (products: { value: string; label: string }[], couponCodes: string[]): RemoteFilter[] => [
  { id: 'status', label: 'Any status', options: STATUS_OPTIONS },
  { id: 'course', label: 'Anything bought', options: products },
  { id: 'method', label: 'Any method', options: METHOD_OPTIONS },
  {
    id: 'coupon',
    label: 'With or without coupon',
    options: [{ value: 'yes', label: 'Used a coupon' }, { value: 'no', label: 'No coupon' }, ...couponCodes.map((c) => ({ value: c, label: c }))],
  },
  { id: 'date', label: 'Any time', options: DATE_OPTIONS },
];

// Bundles, (live) test series and study materials are picked in the same list; their values are "bundle:<id>",
// "series:<id>", "live:<id>" and "material:<id>".
const BUNDLE = 'bundle:';
const SERIES = 'series:';
const LIVE = 'live:';
const MATERIAL = 'material:';

const fieldsFor = (courses: ListedCourse[], bundles: Bundle[], series: TestSeries[], liveSeries: LiveSeries[], materials: StudyMaterial[]): FieldSchema[] => [
  // Searched on the server as they type, so the form never loads every student.
  { key: 'studentId', label: 'Student', type: 'lookup', required: true, lookup: studentLookup },
  {
    key: 'courseId',
    label: 'What was bought (a paid bundle enrolls the student in each of its courses; a paid test series unlocks its tests; a paid study material opens its PDFs)',
    type: 'select',
    required: true,
    options: [
      ...courses.map((c) => ({ value: c._id, label: c.courseTitle })),
      ...bundles.map((b) => ({ value: `${BUNDLE}${b._id}`, label: `${b.title} (bundle)` })),
      ...series.map((s) => ({ value: `${SERIES}${s._id}`, label: `${s.title} (test series)` })),
      ...liveSeries.map((s) => ({ value: `${LIVE}${s._id}`, label: `${s.title} (live test series)` })),
      ...materials.map((m) => ({ value: `${MATERIAL}${m._id}`, label: `${m.title} (study material)` })),
    ],
  },
  { key: 'amount', label: 'Amount', type: 'number', required: true },
  { key: 'status', label: 'Status', type: 'select', required: true, options: STATUS_OPTIONS },
  { key: 'method', label: 'Method', type: 'select', required: true, options: METHOD_OPTIONS },
];

function productInput(value: string) {
  if (value.startsWith(BUNDLE)) return { bundleId: value.slice(BUNDLE.length) };
  if (value.startsWith(SERIES)) return { testSeriesId: value.slice(SERIES.length) };
  if (value.startsWith(LIVE)) return { liveSeriesId: value.slice(LIVE.length) };
  if (value.startsWith(MATERIAL)) return { studyMaterialId: value.slice(MATERIAL.length) };
  return { courseId: value };
}

const toInput = (values: FormValues): PaymentInput => ({
  studentId: String(values.studentId),
  ...productInput(String(values.courseId)),
  amount: Number(values.amount),
  status: values.status as PaymentStatus,
  method: values.method as PaymentMethod,
});

export default function PaymentsView() {
  const [couponCodes, setCouponCodes] = useState<string[]>([]);
  const coursesQuery = useCourses();
  const bundlesQuery = useBundles();
  const seriesQuery = useTestSeriesList();
  const liveSeriesQuery = useLiveSeriesList();
  const materialsQuery = useStudyMaterials();
  const createPayment = useCreatePayment();
  const updatePayment = useUpdatePayment();
  const deletePayment = useDeletePayment();
  const products = [
    ...(coursesQuery.data ?? []).map((c) => ({ value: c._id, label: c.courseTitle })),
    ...(bundlesQuery.data ?? []).map((b) => ({ value: `${BUNDLE}${b._id}`, label: `${b.title} (bundle)` })),
    ...(seriesQuery.data ?? []).map((s) => ({ value: `${SERIES}${s._id}`, label: `${s.title} (test series)` })),
    ...(liveSeriesQuery.data ?? []).map((s) => ({ value: `${LIVE}${s._id}`, label: `${s.title} (live test series)` })),
    ...(materialsQuery.data ?? []).map((m) => ({ value: `${MATERIAL}${m._id}`, label: `${m.title} (study material)` })),
  ];
  const list = useRemoteList(filtersFor(products, couponCodes));
  const pageQuery = usePaymentsPage(list.params);
  // The coupon codes ever used, for the filter (they come with every page).
  const codes = pageQuery.data?.couponCodes;
  if (codes && codes.join() !== couponCodes.join()) setCouponCodes(codes);

  return (
    <QueryState queries={[pageQuery, coursesQuery, bundlesQuery, seriesQuery, liveSeriesQuery, materialsQuery]}>
      {(page, courses, bundles, series, liveSeries, materials) => (
        <CrudCollection
          noun="Payment"
          rows={page.rows}
          remote={{ list, total: page.total, all: page.all, isFetching: pageQuery.isPlaceholderData }}
          columns={COLUMNS}
          fields={fieldsFor(courses, bundles, series, liveSeries, materials)}
          formValues={(p) => (p ? { courseId: productOf(p).value } : {})}
          searchPlaceholder="Search student, phone, email, course, coupon, payment id…"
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
