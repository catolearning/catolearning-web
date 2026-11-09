import Link from 'next/link';
import { discountedPrice, type Course } from '@/features/courses';
import { formatPrice } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import styles from './OrderSummary.module.css';

// Price breakdown + pay button for the checkout page.
interface OrderSummaryProps {
  course: Course;
  isPaying: boolean;
  onPay: () => void;
  className?: string;
}

export default function OrderSummary({ course, isPaying, onPay, className }: OrderSummaryProps) {
  const finalPrice = discountedPrice(course);

  return (
    <div className={cx(styles.card, className)}>
      <p className={styles.heading}>Order summary</p>
      <div className={cx(styles.line, !course.discount && styles.lastLine)}>
        <span>Price</span>
        <span>{formatPrice(course.coursePrice)}</span>
      </div>
      {/* A "Discount (0%) -₹0" line would only add noise. */}
      {course.discount > 0 && (
        <div className={cx(styles.line, styles.lastLine)}>
          <span>Discount ({course.discount}%)</span>
          <span>-{formatPrice((course.discount * course.coursePrice) / 100)}</span>
        </div>
      )}
      <div className={styles.total}>
        <span>Total</span>
        <span>{formatPrice(finalPrice)}</span>
      </div>
      <button type="button" onClick={onPay} disabled={isPaying} className={styles.pay}>
        {isPaying ? 'Processing…' : `Pay ${formatPrice(finalPrice)}`}
      </button>
      <Link href={`/course/${course.slug}`} className={styles.back}>
        Back to course
      </Link>
    </div>
  );
}
