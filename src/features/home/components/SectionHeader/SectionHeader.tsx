import type { ReactNode } from 'react';
import styles from './SectionHeader.module.css';

// Serif section title with a centered lead paragraph under it, used by the
// home page's content sections.
export default function SectionHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <h2 className={styles.title}>{title}</h2>
      {children && <p className={styles.lead}>{children}</p>}
    </>
  );
}
