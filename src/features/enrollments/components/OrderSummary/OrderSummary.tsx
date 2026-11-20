import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CouponPreview } from '@/features/marketing';
import { formatPrice } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import styles from './OrderSummary.module.css';

// Price breakdown + pay button for the checkout page, for a course or a bundle.
interface OrderSummaryProps {
  /** The price before the item's own discount (a course's list price, or a bundle's courses bought separately). */
  price: number;
  /** The item's own discount line ("Discount (20%)", "Bundle saving"); none when 0. */
  discount?: { label: string; amount: number } | null;
  isPaying: boolean;
  onPay: () => void;
  /** A checked coupon's price; the server re-checks it at payment. */
  coupon?: CouponPreview | null;
  /** The coupon field, shown above the total. */
  couponField?: ReactNode;
  /** The payment method choice, just above Pay. */
  methodField?: ReactNode;
  back: { href: string; label: string };
  className?: string;
}

export default function OrderSummary({ price, discount, isPaying, onPay, coupon, couponField, methodField, back, className }: OrderSummaryProps) {
  const hasDiscount = Boolean(discount && discount.amount > 0);
  const finalPrice = coupon ? coupon.amount : Math.round((price - (hasDiscount ? discount!.amount : 0)) * 100) / 100;

  return (
    <div className={cx(styles.card, className)}>
      <p className={styles.heading}>Order summary</p>
      <div className={cx(styles.line, !hasDiscount && !coupon && styles.lastLine)}>
        <span>Price</span>
        <span>{formatPrice(price)}</span>
      </div>
      {/* A "Discount (0%) -₹0" line would only add noise. */}
      {hasDiscount && (
        <div className={cx(styles.line, !coupon && styles.lastLine)}>
          <span>{discount!.label}</span>
          <span>-{formatPrice(discount!.amount)}</span>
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
      {methodField && <div className={styles.method}>{methodField}</div>}
      <button type="button" onClick={onPay} disabled={isPaying} className={styles.pay}>
        {isPaying ? 'Processing…' : `Pay ${formatPrice(finalPrice)}`}
      </button>
      <Link href={back.href} className={styles.back}>
        {back.label}
      </Link>
    </div>
  );
}
