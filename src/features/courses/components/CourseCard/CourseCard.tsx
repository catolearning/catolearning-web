import Image from 'next/image';
import Link from 'next/link';
import { calculateRating, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatDurationShort, formatPrice } from '@/shared/lib/format';
import type { Course } from '@/features/courses/types';
import Badge from '@/shared/ui/Badge';
import StarRating from '@/shared/ui/StarRating';
import styles from './CourseCard.module.css';

// Mobile (single-column grid) gets the compact horizontal row from the
// checkout order summary — thumbnail on the left, details stacked on the
// right — since a full-width stacked card feels oversized at one-per-row.
// From 640px up, where the grid goes multi-column, it reverts to a normal
// stacked card.
// Matches the grid: a 144px thumbnail in the mobile row, then 2-4 columns.
const THUMB_SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 144px';

interface CourseCardProps {
  course: Course;
  /** h3 under a section's h2 (home), h2 straight under the page's h1 (course list). */
  headingLevel?: 2 | 3;
  /** For cards in the first screen: their thumbnail is the page's largest image, so don't lazy-load it. */
  priority?: boolean;
}

const CourseCard = ({ course, headingLevel = 3, priority = false }: CourseCardProps) => {
  const rating = calculateRating(course);
  const lessons = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
  const minutes = lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
  // Coming-soon courses keep their previews closed until launch.
  const hasPreview = !course.isComingSoon && lessons.some((lesson) => lesson.isPreviewFree);
  const Title = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <Link href={`/course/${course.slug}`} className={styles.card}>
      <Image
        className={styles.thumbnail}
        src={course.courseThumbnail}
        alt=""
        width={1056}
        height={594}
        sizes={THUMB_SIZES}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
      />
      <div className={styles.body}>
        <Title className={styles.title}>{course.courseTitle}</Title>
        <p className={styles.educator}>{course.educator?.name}</p>
        {lessons.length > 0 && (
          <p className={styles.facts}>
            {lessons.length} lesson{lessons.length === 1 ? '' : 's'} · <span className={styles.nowrap}>{formatDurationShort(minutes)}</span>
            {hasPreview && <span className={styles.preview}> · Free preview</span>}
          </p>
        )}
        {/* Same height whichever shows, so a grid of mixed cards stays aligned. A
            course without ratings says "New" rather than showing zero stars. */}
        <div className={styles.rating}>
          {course.isComingSoon ? (
            <Badge tone="info">Coming soon</Badge>
          ) : course.courseRatings.length ? (
            <>
              <p className={styles.ratingValue}>{rating.toFixed(1)}</p>
              <StarRating rating={rating} />
              <p className={styles.ratingCount}>({course.courseRatings.length})</p>
            </>
          ) : (
            <Badge tone="success">New</Badge>
          )}
        </div>
        <p className={styles.price}>
          {formatPrice(discountedPrice(course))}
          {course.discount > 0 && (
            <span className={styles.originalPrice}>
              <span className="sr-only">, was </span>
              {formatPrice(course.coursePrice)}
            </span>
          )}
        </p>
      </div>
    </Link>
  );
};

export default CourseCard;
