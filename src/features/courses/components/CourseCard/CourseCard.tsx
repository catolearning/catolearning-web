import Image from 'next/image';
import Link from 'next/link';
import { calculateRating, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatPrice } from '@/shared/lib/format';
import type { Course } from '@/features/courses/types';
import StarRating from '@/shared/ui/StarRating';
import styles from './CourseCard.module.css';

// Mobile (single-column grid) gets the compact horizontal row from the
// checkout order summary — thumbnail on the left, details stacked on the
// right — since a full-width stacked card feels oversized at one-per-row.
// From 640px up, where the grid goes multi-column, it reverts to a normal
// stacked card.
const CourseCard = ({ course }: { course: Course }) => {
  const rating = calculateRating(course);

  return (
    <Link href={'/course/' + course._id} className={styles.card}>
      <Image className={styles.thumbnail} src={course.courseThumbnail} alt="" width={1056} height={594} />
      <div className={styles.body}>
        <h3 className={styles.title}>{course.courseTitle}</h3>
        <p className={styles.educator}>{course.educator?.name}</p>
        <div className={styles.rating}>
          <p className={styles.ratingValue}>{rating}</p>
          <StarRating rating={rating} />
          <p className={styles.ratingCount}>({course.courseRatings.length})</p>
        </div>
        <p className={styles.price}>{formatPrice(discountedPrice(course))}</p>
      </div>
    </Link>
  );
};

export default CourseCard;
