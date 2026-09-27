import Badge, { type BadgeTone } from '@/components/ui/Badge';
import type { PaymentStatus } from '@/types/entities';
import styles from './PaymentStatusBadge.module.css';

const TONES: Record<PaymentStatus, BadgeTone> = {
  paid: 'success',
  pending: 'warning',
  refunded: 'info',
  failed: 'danger',
};

export default function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge tone={TONES[status]} className={styles.badge}>
      {status}
    </Badge>
  );
}
