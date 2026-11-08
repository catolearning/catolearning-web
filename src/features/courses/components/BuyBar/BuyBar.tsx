import Link from 'next/link';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import { formatPrice } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import type { Course } from '@/features/courses/types';
import styles from './BuyBar.module.css';

interface BuyBarProps {
  course: Course;
  isEnrolled: boolean;
  /** Shown once the card's own button has scrolled out of view. */
  visible: boolean;
  onEnroll: () => void;
}

// Phones and tablets: the price and the button, pinned to the bottom (above
// the site's tab bar) once the purchase card's button has scrolled away, so
// enrolling is always one tap. Wide screens keep the card itself in view.
export default function BuyBar({ course, isEnrolled, visible, onEnroll }: BuyBarProps) {
  return (
    <div className={cx(styles.bar, visible && styles.visible)} aria-hidden={!visible} inert={!visible}>
      <div className={styles.price}>
        <span className={styles.amount}>{formatPrice(discountedPrice(course))}</span>
        {course.discount > 0 && !isEnrolled && <span className={styles.original}>{formatPrice(course.coursePrice)}</span>}
      </div>
      {isEnrolled ? (
        <Link href={`/player/${course._id}`} className={styles.button}>
          Go to course
        </Link>
      ) : (
        <button type="button" className={styles.button} onClick={onEnroll}>
          Enroll now
        </button>
      )}
    </div>
  );
}
