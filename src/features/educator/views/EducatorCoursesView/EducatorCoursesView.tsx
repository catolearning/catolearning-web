'use client';

import Link from 'next/link';
import { useEducatorOverview } from '@/features/educator/queries/overview';
import EducatorCourseRow from '@/features/educator/components/EducatorCourseRow';
import QueryState from '@/shared/ui/QueryState';
import styles from './EducatorCoursesView.module.css';

// The educator's courses, with a way to start a new one. Each opens the editor (locked while in review).
export default function EducatorCoursesView() {
  const overviewQuery = useEducatorOverview();
  return (
    <QueryState queries={[overviewQuery]}>
      {({ courses }) => (
        <div className={styles.page}>
          <div className={styles.head}>
            <p className={styles.lead}>Write a course, save it as you go, and submit it when it&apos;s ready. An admin reviews it, sets the price and publishes it.</p>
            <Link href="/educator/courses/new" className={styles.newCourse}>
              + New course
            </Link>
          </div>
          {courses.length ? (
            <ul className={styles.list}>
              {courses.map((course) => (
                <EducatorCourseRow key={course._id} course={course} />
              ))}
            </ul>
          ) : (
            <p className={styles.lead}>No courses yet.</p>
          )}
        </div>
      )}
    </QueryState>
  );
}
