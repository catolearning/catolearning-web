'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import Badge from '@/shared/ui/Badge';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import { dateFilter, optionsFrom, type ListFilter } from '@/shared/data-table/FilterBar';
import { useDeleteCourse, useSaveCourseOrder } from '@/features/courses/queries/courses';
import OrderButton from '@/shared/data-table/OrderButton';
import { calculateRating, courseStatus, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatCurrency } from '@/shared/lib/format';
import type { ListedCourse as Course } from '@/features/courses/types';
import styles from './CoursesTable.module.css';
import { useUndoDelete } from '@/features/bin';
import DuplicateCourseButton from '@/features/courses/components/DuplicateCourse';

interface CoursesTableProps {
  rows: Course[];
  emptyLabel: string;
}

const BASE_PATH = '/admin/courses';

// An educator's submission waiting for an admin (a draft to publish, or a live course's changes to apply).
const waitingForReview = (row: Course) => row.review?.status === 'submitted';

const filtersFor = (rows: Course[]): ListFilter<Course>[] => [
  {
    id: 'review',
    label: 'Any review',
    options: [
      { value: 'waiting', label: `Waiting for review (${rows.filter(waitingForReview).length})` },
      { value: 'returned', label: 'Sent back to the educator' },
    ],
    test: (row, v) => (v === 'waiting' ? waitingForReview(row) : row.review?.status === 'returned'),
  },
  {
    id: 'status',
    label: 'Any status',
    options: ['Published', 'Coming soon', 'Draft'].map((s) => ({ value: s, label: s })),
    test: (row, v) => courseStatus(row).label === v,
  },
  {
    id: 'educator',
    label: 'Any educator',
    options: optionsFrom(rows, (row) => (row.educator ? { value: row.educator._id, label: row.educator.name } : null)),
    test: (row, v) => row.educator?._id === v,
  },
  {
    id: 'students',
    label: 'Any students',
    options: [
      { value: 'yes', label: 'Has students' },
      { value: 'no', label: 'No students yet' },
    ],
    test: (row, v) => row.enrollmentCount > 0 === (v === 'yes'),
  },
  {
    id: 'price',
    label: 'Free or paid',
    options: [
      { value: 'free', label: 'Free' },
      { value: 'paid', label: 'Paid' },
      { value: 'discount', label: 'On discount' },
    ],
    test: (row, v) => (v === 'free' ? discountedPrice(row) <= 0 : v === 'paid' ? discountedPrice(row) > 0 : row.discount > 0),
  },
  dateFilter((row) => row.createdAt, 'Created any time'),
];

export default function CoursesTable({ rows, emptyLabel }: CoursesTableProps) {
  const deleteCourse = useDeleteCourse();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const router = useRouter();
  const saveOrder = useSaveCourseOrder();

  const columns: Column<Course>[] = [
    {
      key: 'courseTitle',
      label: 'Course',
      render: (row) => (
        <div className={styles.course}>
          <Image src={row.courseThumbnail} alt="" width={64} height={36} className={styles.thumb} />
          <span className={styles.title}>{row.courseTitle}</span>
        </div>
      ),
    },
    { key: 'educator', label: 'Educator', render: (row) => row.educator?.name ?? '—' },
    {
      key: 'coursePrice',
      label: 'Price',
      render: (row) => <span className={styles.price}>{formatCurrency(Math.round(discountedPrice(row)))}</span>,
    },
    { key: 'enrollmentCount', label: 'Students', render: (row) => row.enrollmentCount },
    { key: 'rating', label: 'Rating', render: (row) => calculateRating(row) },
    {
      key: 'isPublished',
      label: 'Status',
      render: (row) => {
        const status = courseStatus(row);
        return (
          <span className={styles.statuses}>
            <Badge tone={status.tone}>{status.label}</Badge>
            {waitingForReview(row) && <Badge tone="warning">{row.review?.hasPendingEdit ? 'Changes to review' : 'Waiting for review'}</Badge>}
            {row.review?.status === 'returned' && <Badge tone="neutral">Sent back</Badge>}
          </span>
        );
      },
    },
    // A new draft with the same content (a button in a row doesn't open the course).
    { key: 'duplicate', label: 'Copy', render: (row) => <DuplicateCourseButton courseId={row._id} /> },
  ];

  const handleDelete = (row: Course) =>
    deleteCourse.mutate(row._id, {
      onSuccess: (result) => undoDelete(result, 'Course deleted'),
      onError: (error) => toast.error(error.message),
    });

  return (
    <CollectionTable
      columns={columns}
      rows={rows}
      searchKeys={['courseTitle', 'slug']}
      searchText={(row) => row.educator?.name ?? ''}
      filters={filtersFor(rows)}
      searchPlaceholder="Search course or educator…"
      newHref={`${BASE_PATH}/new`}
      newLabel="New Course"
      actions={
        <OrderButton
          noun="courses"
          hint="This is the order on the home page (its first 6) and the Courses page."
          items={rows.map((c) => ({ id: c._id, title: c.courseTitle, imageUrl: c.courseThumbnail, note: courseStatus(c).label }))}
          onSave={(ids) => saveOrder.mutateAsync(ids)}
        />
      }
      onEdit={(row) => router.push(`${BASE_PATH}/${row._id}`)}
      onDelete={handleDelete}
      deleteText={{ label: 'Delete', title: 'Delete this course?', message: 'It moves to the Bin, where you can restore it for 7 days.', confirm: 'Delete' }}
      emptyLabel={emptyLabel}
    />
  );
}
