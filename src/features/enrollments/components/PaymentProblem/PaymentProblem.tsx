import Link from 'next/link';
import { whatsappLink } from '@/features/legal';
import styles from './PaymentProblem.module.css';

// Shown, and kept up, when Razorpay took the money but our server couldn't
// confirm it yet. Razorpay's webhook still completes the order, so the
// student is told not to pay again and given the id to quote if it doesn't.
export default function PaymentProblem({ paymentId, onDismiss }: { paymentId: string; onDismiss: () => void }) {
  return (
    <div role="alert" className={styles.panel}>
      <p className={styles.title}>Your payment went through, but we couldn’t confirm it yet</p>
      <p className={styles.text}>
        Please don’t pay again. We usually finish it on our side within a few minutes, and it will then show in{' '}
        <Link href="/my-enrollments">My learning</Link>. If it doesn’t, message us with your payment ID and we’ll sort it out.
      </p>
      <p className={styles.id}>
        Payment ID: <code>{paymentId}</code>
      </p>
      <div className={styles.actions}>
        <a href={whatsappLink(`Hi, my payment ${paymentId} went through but my purchase isn't showing yet.`)} target="_blank" rel="noopener noreferrer" className={styles.primary}>
          Message us on WhatsApp
        </a>
        <button type="button" onClick={onDismiss} className={styles.secondary}>
          Close
        </button>
      </div>
    </div>
  );
}
