import type { ReactNode } from 'react';
import type { IconComponent } from '@/components/ui/icons';
import styles from './StatCard.module.css';

// Dashboard KPI tile: icon badge + big value + label. Lay several out in a
// wrapping flex row; each grows to share the width.
export default function StatCard({ icon: Icon, label, value }: { icon: IconComponent; label: string; value: ReactNode }) {
  return (
    <div className={styles.card}>
      <div className={styles.iconWrap}>
        <Icon />
      </div>
      <div>
        <p className={styles.value}>{value}</p>
        <p className={styles.label}>{label}</p>
      </div>
    </div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}
