'use client';

import Link from 'next/link';
import { useAdminAlerts } from '@/features/system/queries/system';
import cx from '@/shared/lib/cx';
import styles from './AdminAlerts.module.css';

// "Needs your attention" on the admin Dashboard: nothing at all when everything's fine.
export default function AdminAlerts() {
  const { data } = useAdminAlerts();
  if (!data?.length) return null;
  return (
    <section className={styles.alerts} aria-label="Needs your attention">
      {data.map((a) => (
        <p key={a.message} className={cx(styles.alert, styles[a.level])}>
          <span>{a.message}</span>
          <Link href={a.href} className={styles.link}>
            Details
          </Link>
        </p>
      ))}
    </section>
  );
}
