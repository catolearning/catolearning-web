'use client';

import Link from 'next/link';
import { useState } from 'react';
import AddCollegeStudents from '@/features/people/components/AddCollegeStudents';
import CollegeShare from '@/features/people/components/CollegeShare';
import { useCollege, useCollegeStudents, useRemoveCollegeStudents } from '@/features/people/queries/colleges';
import type { Student } from '@/features/people/types';
import { assets } from '@/assets/assets';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import { dateFilter } from '@/shared/data-table/FilterBar';
import PersonCell from '@/shared/data-table/PersonCell';
import { formatDate } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './CollegeView.module.css';

const COLUMNS: Column<Student>[] = [
  { key: 'name', label: 'Student', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.default_avatar} name={row.name} /> },
  { key: 'email', label: 'Email' },
  { key: 'collegeJoinedAt', label: 'In this college since', render: (row) => (row.collegeJoinedAt ? formatDate(row.collegeJoinedAt) : '—') },
  { key: 'enrollments', label: 'Enrollments', render: (row) => row.enrollmentCount },
];

const FILTERS = [
  {
    id: 'enrolled',
    label: 'All students',
    options: [
      { value: 'yes', label: 'Enrolled in a course' },
      { value: 'no', label: 'Not enrolled yet' },
    ],
    test: (row: Student, v: string) => (v === 'yes' ? row.enrollmentCount > 0 : row.enrollmentCount === 0),
  },
  dateFilter<Student>((row) => row.collegeJoinedAt, 'Added any time'),
];

// One college (/admin/colleges/[id]): its students, Add students (pick accounts or paste emails),
// Remove from college, and its join link and QR code for students to add themselves.
export default function CollegeView({ collegeId }: { collegeId: string }) {
  const collegeQuery = useCollege(collegeId);
  const studentsQuery = useCollegeStudents(collegeId);
  const remove = useRemoveCollegeStudents(collegeId);
  const toast = useToast();
  const [adding, setAdding] = useState(false);

  const removeOne = async (student: Student) => {
    try {
      await remove.mutateAsync([student._id]);
      toast.success(`${student.name} removed from the college`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the student');
    }
  };

  return (
    <div className={styles.page}>
      <Link href="/admin/colleges" className={styles.back}>
        ← All colleges
      </Link>
      <QueryState queries={[collegeQuery, studentsQuery]}>
        {(college, students) => (
          <>
            <div className={styles.head}>
              <div>
                <h2 className={styles.title}>{college.name}</h2>
                <p className={styles.meta}>
                  {[college.place, `${students.length} ${students.length === 1 ? 'student' : 'students'}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className={styles.join}>
                <span className={styles.joinLabel}>
                  Join link <code className={styles.code}>{college.code}</code> {college.isOpen ? <Badge tone="success">Open</Badge> : <Badge>Closed</Badge>}
                </span>
                <CollegeShare college={college} />
              </div>
            </div>
            <CollectionTable
              rows={students}
              columns={COLUMNS}
              searchKeys={['name', 'email']}
              filters={FILTERS}
              searchPlaceholder="Search name or email…"
              onNew={() => setAdding(true)}
              newLabel="Add students"
              onDelete={removeOne}
              deleteText={(row) => ({
                label: 'Remove from college',
                title: `Remove ${row.name} from ${college.name}?`,
                message: 'Their account, courses and tests stay as they are; they are just no longer grouped under this college. You can add them back any time.',
                confirm: 'Remove',
              })}
              emptyLabel="No students in this college yet. Add them here, or share the join link."
            />
            {adding && <AddCollegeStudents college={college} onClose={() => setAdding(false)} />}
          </>
        )}
      </QueryState>
    </div>
  );
}
