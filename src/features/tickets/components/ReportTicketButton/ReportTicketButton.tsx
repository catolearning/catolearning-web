'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/features/auth';
import TicketDrawer from '@/features/tickets/components/TicketDrawer';
import { useTicketBoard } from '@/features/tickets/queries/tickets';
import { accessTo, pageForPath } from '@/shared/permissions';
import { IconTicket } from '@/shared/ui/icons';
import styles from './ReportTicketButton.module.css';

// "Report a bug or idea", in the admin top bar on every page: raises a ticket without leaving the
// page, already set to the page it's about and noting its address. Shown to those who may raise tickets.
interface ReportTicketButtonProps {
  /** 'link': a text link, e.g. at the end of a Help article. */
  variant?: 'topbar' | 'link';
  label?: string;
}

export default function ReportTicketButton({ variant = 'topbar', label = 'Raise a ticket' }: ReportTicketButtonProps) {
  const pathname = usePathname();
  const { permissions } = useAuth();
  const [open, setOpen] = useState(false);
  // The admins it can go to; loaded only once it's opened.
  const boardQuery = useTicketBoard(open);
  if (accessTo(permissions, 'tickets') !== 'manage') return null;
  const page = pageForPath(pathname);

  return (
    <>
      {variant === 'link' ? (
        <button type="button" className={styles.link} onClick={() => setOpen(true)}>
          {label}
        </button>
      ) : (
        <button type="button" className={styles.button} onClick={() => setOpen(true)} aria-label="Report a bug or suggest a feature" title="Report a bug or suggest a feature">
          <IconTicket className={styles.icon} />
          <span className={styles.text}>Report</span>
        </button>
      )}
      {open && (
        <TicketDrawer
          ticket={null}
          people={boardQuery.data?.people ?? []}
          defaults={{ type: 'bug', area: page && page !== 'staff' && page !== 'tickets' ? page : '', steps: `On ${pathname}\n1. ` }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
