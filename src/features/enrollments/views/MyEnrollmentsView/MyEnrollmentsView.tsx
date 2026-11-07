'use client';

import { RequireRole } from '@/features/auth';
import QueryState from '@/shared/ui/QueryState';
import EnrollmentsTable from '@/features/enrollments/components/EnrollmentsTable';
import ContinueLearning from '@/features/enrollments/components/ContinueLearning';
import { useCourses } from '@/features/courses';
import { useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useMyProgress } from '@/features/enrollments/queries/progress';
import styles from './MyEnrollmentsView.module.css';

export default function MyEnrollmentsView() {
  return (
    <RequireRole role="student">
      <div className={styles.page}>
        <h1 className={styles.title}>My Enrollments</h1>
        <ContinueLearning className={styles.continue} />
        <MyEnrollments />
      </div>
    </RequireRole>
  );
}

function MyEnrollments() {
  const enrollmentsQuery = useMyEnrollments();
  const coursesQuery = useCourses();
  const progressQuery = useMyProgress();

  return (
    <QueryState queries={[enrollmentsQuery, coursesQuery, progressQuery]}>
      {(enrollments, courses, progress) => {
        const enrolledIds = new Set(enrollments.map((e) => e.courseId));
        return (
          <EnrollmentsTable
            courses={courses.filter((c) => enrolledIds.has(c._id))}
            progressById={Object.fromEntries(progress.map((p) => [p.courseId, p]))}
          />
        );
      }}
    </QueryState>
  );
}
