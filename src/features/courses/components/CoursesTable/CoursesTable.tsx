'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import Badge from '@/shared/ui/Badge';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import { useDeleteCourse } from '@/features/courses/queries/courses';
import { calculateRating, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatCurrency } from '@/shared/lib/format';
import type { Course } from '@/features/courses/types';
import styles from './CoursesTable.module.css';

interface CoursesTableProps {
  rows: Course[];
  basePath: string;
  showEducator?: boolean;
  emptyLabel: string;
}

// Course list shared by the admin and instructor panels. The admin view
// shows every course plus an Educator column; the instructor view passes
// only their own courses and hides it.
export default function CoursesTable({ rows, basePath, showEducator = false, emptyLabel }: CoursesTableProps) {
  const deleteCourse = useDeleteCourse();
  const toast = useToast();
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
    ...(showEducator ? [{ key: 'educator', label: 'Educator', render: (row: Course) => row.educator?.name ?? '—' }] : []),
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
      render: (row) => <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge>,
    },
  ];

  const handleDelete = (row: Course) =>
    deleteCourse.mutate(row._id, {
      onSuccess: () => toast.success('Course deleted'),
      onError: (error) => toast.error(error.message),
    });

  return (
    <CollectionTable
      columns={columns}
      rows={rows}
      searchKeys={['courseTitle']}
      newHref={`${basePath}/new`}
      newLabel="New Course"
      onEdit={(row) => router.push(`${basePath}/${row._id}`)}
      onDelete={handleDelete}
      emptyLabel={emptyLabel}
    />
  );
}
