import Link from 'next/link';
import type { ReactNode } from 'react';
import type { IconComponent } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './StatCard.module.css';

// Dashboard KPI tile: icon badge + big value + label. Lay several out in a
// wrapping flex row; each grows to share the width. With `href` the whole
// tile opens the page behind the number.
export default function StatCard({ icon: Icon, label, value, href }: { icon: IconComponent; label: string; value: ReactNode; href?: string }) {
  const body = (
    <>
      <div className={styles.iconWrap}>
        <Icon />
      </div>
      <div>
        <p className={styles.value}>{value}</p>
        <p className={styles.label}>{label}</p>
      </div>
    </>
  );
  return href ? (
    <Link href={href} className={cx(styles.card, styles.link)}>
      {body}
    </Link>
  ) : (
    <div className={styles.card}>{body}</div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}
