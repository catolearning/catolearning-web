import type { ReactNode } from 'react';
import { COMPANY } from '@/features/legal/lib/company';
import styles from './LegalPage.module.css';

// Shared layout of the about, contact and policy pages: a title and prose.
export default function LegalPage({ title, showUpdated = true, children }: { title: string; showUpdated?: boolean; children: ReactNode }) {
  return (
    <article className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      {showUpdated && <p className={styles.updated}>Last updated: {COMPANY.updated}</p>}
      <div className={styles.body}>{children}</div>
    </article>
  );
}
