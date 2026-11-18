'use client';

import { useAuth } from '@/features/auth';
import { ReportTicketButton } from '@/features/tickets';
import { accessTo } from '@/shared/permissions';
import styles from './HelpFooter.module.css';

/** The end of every article: raise a ticket about it, for those who may (Tickets: manage). */
export default function HelpFooter() {
  const { permissions } = useAuth();
  if (accessTo(permissions, 'tickets') !== 'manage') return null;
  return (
    <p className={styles.footer}>
      Still stuck, or found a bug? <ReportTicketButton variant="link" label="Raise a ticket" />
    </p>
  );
}
