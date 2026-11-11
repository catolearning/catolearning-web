import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CouponPreview } from '@/features/marketing';
import { discountedPrice, type Course } from '@/features/courses';
import { formatPrice } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import styles from './OrderSummary.module.css';

// Price breakdown + pay button for the checkout page.
interface OrderSummaryProps {
  course: Course;
  isPaying: boolean;
  onPay: () => void;
  /** A checked coupon's price; the server re-checks it at payment. */
  coupon?: CouponPreview | null;
  /** The coupon field, shown above the total. */
  couponField?: ReactNode;
  className?: string;
}

export default function OrderSummary({ course, isPaying, onPay, coupon, couponField, className }: OrderSummaryProps) {
  const finalPrice = coupon ? coupon.amount : discountedPrice(course);

  return (
    <div className={cx(styles.card, className)}>
      <p className={styles.heading}>Order summary</p>
      <div className={cx(styles.line, !course.discount && !coupon && styles.lastLine)}>
        <span>Price</span>
        <span>{formatPrice(course.coursePrice)}</span>
      </div>
      {/* A "Discount (0%) -₹0" line would only add noise. */}
      {course.discount > 0 && (
        <div className={cx(styles.line, !coupon && styles.lastLine)}>
          <span>Discount ({course.discount}%)</span>
          <span>-{formatPrice((course.discount * course.coursePrice) / 100)}</span>
        </div>
      )}
      {coupon && (
        <div className={cx(styles.line, styles.lastLine)}>
          <span>Coupon ({coupon.code})</span>
          <span>-{formatPrice(coupon.saved)}</span>
        </div>
      )}
      {couponField && <div className={styles.coupon}>{couponField}</div>}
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
