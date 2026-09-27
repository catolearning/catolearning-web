'use client';

import Link from 'next/link';
import { IconMenu } from '@/components/ui/icons';
import styles from './Topbar.module.css';

export default function Topbar({ title, onMenuClick }: { title: string; onMenuClick: () => void }) {
  return (
    <header className={styles.topbar}>
      <div className={styles.lead}>
        <button type="button" onClick={onMenuClick} aria-label="Open menu" className={styles.menu}>
          <IconMenu />
        </button>
        <h1 className={styles.title}>{title}</h1>
      </div>
      <Link href="/" className={styles.viewSite}>
        View site
      </Link>
    </header>
  );
}
