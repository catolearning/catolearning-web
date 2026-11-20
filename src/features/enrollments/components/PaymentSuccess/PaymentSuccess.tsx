import Link from 'next/link';
import { IconCheck } from '@/shared/ui/icons';
import styles from './PaymentSuccess.module.css';

interface PaymentSuccessProps {
  /** What was bought, as the student saw it. */
  title: string;
  /** What it gives them, in a line ("Every test in the series is yours."). */
  detail: string;
  /** The one thing to do next: watch, practise, read. Left out when My learning is the next step. */
  start?: { href: string; label: string };
}

// Shown on the checkout page once a payment is confirmed, the same for every product: what they
// now have, a button straight into it, and the way to My learning, where everything they own lives.
export default function PaymentSuccess({ title, detail, start }: PaymentSuccessProps) {
  return (
    <div className={styles.page}>
      <div className={styles.card} role="status">
        <span className={styles.icon} aria-hidden="true">
          <IconCheck />
        </span>
        <h1 className={styles.title}>Payment successful</h1>
        <p className={styles.product}>{title}</p>
        <p className={styles.detail}>{detail}</p>
        <div className={styles.actions}>
          {start && (
            <Link href={start.href} className={styles.primary}>
              {start.label}
            </Link>
          )}
          <Link href="/my-enrollments" className={start ? styles.secondary : styles.primary}>
            Go to My learning
          </Link>
        </div>
      </div>
    </div>
  );
}
