'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import Badge from '@/shared/ui/Badge';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import { useDeleteCourse } from '@/features/courses/queries/courses';
import { calculateRating, courseStatus, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatCurrency } from '@/shared/lib/format';
import type { Course } from '@/features/courses/types';
import styles from './CoursesTable.module.css';
import { useUndoDelete } from '@/features/bin';

interface CoursesTableProps {
  rows: Course[];
  emptyLabel: string;
}

const BASE_PATH = '/admin/courses';

export default function CoursesTable({ rows, emptyLabel }: CoursesTableProps) {
  const deleteCourse = useDeleteCourse();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const router = useRouter();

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
        return <Badge tone={status.tone}>{status.label}</Badge>;
      },
    },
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
      searchKeys={['courseTitle']}
      newHref={`${BASE_PATH}/new`}
      newLabel="New Course"
      onEdit={(row) => router.push(`${BASE_PATH}/${row._id}`)}
      onDelete={handleDelete}
      deleteText={{ label: 'Delete', title: 'Delete this course?', message: 'It moves to the Bin, where you can restore it for 7 days.', confirm: 'Delete' }}
      emptyLabel={emptyLabel}
    />
  );
}
