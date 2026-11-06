'use client';

import type { ReactNode } from 'react';
import type { LogEntry } from '@/features/logs/types';
import { LOCALE } from '@/shared/lib/constants';
import { formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Drawer, { DrawerBody, DrawerHeader, DrawerTitle } from '@/shared/ui/Drawer';
import { LEVEL_LABEL, LEVEL_TONE } from '../../lib/levels';
import styles from './LogDetail.module.css';

// Everything recorded about one request, plus the raw JSON.
export default function LogDetail({ entry, onClose }: { entry: LogEntry; onClose: () => void }) {
  const user = entry.user ? entry.user.name || entry.user.email || `Deleted account (${entry.user._id})` : 'Signed out';
  const rows: [string, ReactNode][] = [
    ['Time', new Date(entry.createdAt).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'medium' })],
    ['Level', <Badge key="level" tone={LEVEL_TONE[entry.level]}>{LEVEL_LABEL[entry.level]}</Badge>],
    ['Request', <code key="req" className={styles.code}>{`${entry.method} ${entry.url}`}</code>],
    ['Status', entry.status],
    ['Duration', `${entry.durationMs} ms`],
    ['IP address', entry.ip ?? '—'],
    ['User', entry.user?.email && entry.user.name ? `${entry.user.name} (${entry.user.email})` : user],
    ['Browser', entry.userAgent ?? '—'],
  ];

  return (
    <Drawer size="lg" onClose={onClose} aria-label="Log details">
      <DrawerHeader onClose={onClose}>
        <DrawerTitle>Request · {formatDateTime(entry.createdAt)}</DrawerTitle>
      </DrawerHeader>
      <DrawerBody className={styles.body}>
        <dl className={styles.list}>
          {rows.map(([label, value]) => (
            <div key={label} className={styles.row}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {entry.error && (
          <section>
            <h3 className={styles.heading}>Error</h3>
            <pre className={styles.pre}>{entry.error}</pre>
          </section>
        )}
        <section>
          <h3 className={styles.heading}>Raw</h3>
          <pre className={styles.pre}>{JSON.stringify(entry, null, 2)}</pre>
        </section>
      </DrawerBody>
    </Drawer>
  );
}
