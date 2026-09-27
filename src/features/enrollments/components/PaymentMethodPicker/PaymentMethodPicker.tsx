import cx from '@/shared/lib/cx';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './PaymentMethodPicker.module.css';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'card', label: 'Card' },
  { id: 'upi', label: 'UPI' },
  { id: 'netbanking', label: 'Netbanking' },
];

// Segmented Card / UPI / Netbanking choice (mock — nothing is charged).
export default function PaymentMethodPicker({ value, onChange }: { value: PaymentMethod; onChange: (method: PaymentMethod) => void }) {
  return (
    <div className={styles.picker}>
      <p className={styles.heading}>Payment method</p>
      <div className={styles.options}>
        {PAYMENT_METHODS.map((m) => (
          <button key={m.id} type="button" onClick={() => onChange(m.id)} className={cx(styles.option, value === m.id && styles.selected)}>
            {m.label}
          </button>
        ))}
      </div>
      <p className={styles.note}>Demo mode — no real payment is processed.</p>
    </div>
  );
}
