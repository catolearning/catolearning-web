import Link from 'next/link';
import { useId } from 'react';
import cx from '@/shared/lib/cx';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './PaymentMethodPicker.module.css';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'card', label: 'Card' },
  { id: 'upi', label: 'UPI' },
  { id: 'netbanking', label: 'Netbanking' },
];

// Segmented Card / UPI / Netbanking choice; Razorpay's popup opens on that method.
// It sits in the order summary, above Pay, so on phones it's chosen before paying, not found after.
export default function PaymentMethodPicker({ value, onChange, className }: { value: PaymentMethod; onChange: (method: PaymentMethod) => void; className?: string }) {
  const id = useId();
  return (
    <div className={cx(styles.picker, className)}>
      <p id={id} className={styles.heading}>
        Payment method
      </p>
      <div className={styles.options} role="group" aria-labelledby={id}>
        {PAYMENT_METHODS.map((m) => (
          <button key={m.id} type="button" onClick={() => onChange(m.id)} aria-pressed={value === m.id} className={cx(styles.option, value === m.id && styles.selected)}>
            {m.label}
          </button>
        ))}
      </div>
      <p className={cx(styles.note, styles.secure)}>
        <svg className={styles.lock} viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <span>Payments are processed securely by Razorpay. We never see or store your card or UPI details.</span>
      </p>
      <p className={styles.note}>
        All purchases are final. See our <Link href="/refund-policy">refund policy</Link>.
      </p>
    </div>
  );
}
