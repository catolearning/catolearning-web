import Image from 'next/image';
import Link from 'next/link';
import { educatorCourseStatus } from '@/features/educator/lib/status';
import type { EducatorCourseSummary } from '@/features/educator/types';
import Badge from '@/shared/ui/Badge';
import styles from './EducatorCourseRow.module.css';

// One of the educator's courses: where it stands (listing and review), counts only, and what they
// can do with it. `adminView`: an admin looking at their panel, whose links go to the admin pages.
export default function EducatorCourseRow({ course, adminView = false }: { course: EducatorCourseSummary; adminView?: boolean }) {
  const status = educatorCourseStatus(course);
  const listed = course.isPublished || course.isComingSoon;
  const editHref = adminView ? `/admin/courses/${course._id}` : `/educator/courses/${course._id}`;
  const analyticsHref = adminView ? `/admin/courses/${course._id}/analytics` : `/educator/courses/${course._id}/analytics`;
  return (
    <li className={styles.course}>
      <Image src={course.courseThumbnail} alt="" width={160} height={90} sizes="160px" className={styles.thumb} />
      <div className={styles.courseBody}>
        <span className={styles.badges}>
          <Badge tone={status.tone}>{status.label}</Badge>
          {course.isCoEducator && <Badge tone="neutral">Co-educator</Badge>}
        </span>
        <h3 className={styles.courseTitle}>{course.courseTitle}</h3>
        <p className={styles.facts}>
          {`${course.lessonCount} lesson${course.lessonCount === 1 ? '' : 's'} · ${course.studentCount} student${course.studentCount === 1 ? '' : 's'} · `}
          {course.rating ? `★ ${course.rating.average.toFixed(1)} (${course.rating.count})` : 'No ratings yet'}
        </p>
      </div>
      <div className={styles.links}>
        <Link href={editHref} className={styles.view}>
          {adminView ? 'Open in editor' : course.review.status === 'submitted' ? 'View' : 'Edit'}
        </Link>
        {course.lessonCount > 0 && (
          <Link href={analyticsHref} className={styles.view}>
            Lesson analytics
          </Link>
        )}
        {listed && (
          <Link href={`/course/${course.slug}`} target="_blank" className={styles.view}>
            View page ↗
          </Link>
        )}
      </div>
      {course.review.status === 'returned' && course.review.note && <p className={styles.review}>{`Admin’s note: ${course.review.note}`}</p>}
    </li>
  );
}
