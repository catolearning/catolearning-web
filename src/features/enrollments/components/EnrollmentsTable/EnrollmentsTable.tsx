import Link from 'next/link';
import Image from 'next/image';
import ProgressBar from '@/shared/ui/ProgressBar';
import { calculateCourseDuration, calculateNoOfLessons } from '@/features/courses/lib/courseStats';
import cx from '@/shared/lib/cx';
import type { Course } from '@/features/courses/types';
import type { CourseProgress } from '@/features/enrollments/types';
import styles from './EnrollmentsTable.module.css';

// One row per enrolled course: thumbnail + title + progress, duration,
// lessons completed and a continue/completed link into the player. On
// phones only the course and status columns are shown.
interface EnrollmentsTableProps {
  courses: Course[];
  /** The student's progress, by courseId; unwatched courses have none. */
  progressById: Record<string, CourseProgress>;
}

export default function EnrollmentsTable({ courses, progressById }: EnrollmentsTableProps) {
  return (
    <table className={styles.table}>
      <thead className={styles.thead}>
        <tr>
          <th className={styles.th}>Course</th>
          <th className={cx(styles.th, styles.wideOnly)}>Duration</th>
          <th className={cx(styles.th, styles.wideOnly)}>Completed</th>
          <th className={styles.th}>Status</th>
        </tr>
      </thead>
      <tbody className={styles.tbody}>
        {courses.map((course) => {
          const totalLessons = calculateNoOfLessons(course);
          const completed = progressById[course._id]?.lessonCompleted.length ?? 0;
          const percent = totalLessons ? (completed * 100) / totalLessons : 0;

          return (
            <tr key={course._id} className={styles.row}>
              <td className={styles.courseCell}>
                <Image src={course.courseThumbnail} alt="" width={1056} height={594} className={styles.thumbnail} />
                <div className={styles.courseInfo}>
                  <p className={styles.courseTitle}>{course.courseTitle}</p>
                  <ProgressBar className={styles.progress} percent={percent} />
                </div>
              </td>
              <td className={cx(styles.td, styles.wideOnly)}>{calculateCourseDuration(course)}</td>
              <td className={cx(styles.td, styles.wideOnly)}>
                {completed} / {totalLessons}
                <span className={styles.unit}>Lessons</span>
              </td>
              <td className={cx(styles.td, styles.statusCell)}>
                <Link href={'/player/' + course._id} className={styles.status}>
                  {totalLessons && completed / totalLessons === 1 ? 'Completed' : 'On Going'}
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
