import { calculateRating } from '@/features/courses/lib/courseStats';
import Badge from '@/shared/ui/Badge';
import StarRating from '@/shared/ui/StarRating';
import cx from '@/shared/lib/cx';
import type { Course } from '@/features/courses/types';
import styles from './CourseHeader.module.css';

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

// Title, description teaser, rating/enrollment line and educator credit at
// the top of a course's page.
export default function CourseHeader({ course }: { course: Course }) {
  const rating = calculateRating(course);

  return (
    <>
      <h1 className={styles.title}>{course.courseTitle}</h1>
      {/* .rich-text (styles/globals.css) sets this block's type; .teaser bumps it from 768px */}
      <div className={cx('rich-text', styles.teaser)} dangerouslySetInnerHTML={{ __html: course.courseDescription.slice(0, 200) }} />

      {course.isComingSoon ? (
        <div className={styles.meta}>
          <Badge tone="info">Coming soon</Badge>
        </div>
      ) : (
        <div className={styles.meta}>
          <p>{rating}</p>
          <StarRating rating={rating} size="sm" />
          <p className={styles.accent}>({plural(course.courseRatings.length, 'rating')})</p>
          <p>{plural(course.enrollmentCount, 'student')}</p>
        </div>
      )}

      <p className={styles.byline}>
        Course by <span className={styles.educator}>{course.educator?.name}</span>
      </p>
    </>
  );
}
