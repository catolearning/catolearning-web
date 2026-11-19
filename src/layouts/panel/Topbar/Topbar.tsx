'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconMenu, IconMoon, IconSearch, IconSun } from '@/shared/ui/icons';
import { usePanelTheme } from '../panelTheme';
import styles from './Topbar.module.css';

interface TopbarProps {
  title: string;
  hint?: string;
  onMenuClick: () => void;
  onJumpClick: () => void;
  /** Who else is in the panel now. */
  presence?: ReactNode;
  /** More buttons before the page jumper, e.g. Report a bug. */
  actions?: ReactNode;
}

export default function Topbar({ title, hint, onMenuClick, onJumpClick, presence, actions }: TopbarProps) {
  const { theme, toggle } = usePanelTheme();
  const dark = theme === 'dark';
  return (
    <header className={styles.topbar}>
      <div className={styles.lead}>
        <button type="button" onClick={onMenuClick} aria-label="Open menu" className={styles.menu}>
          <IconMenu />
        </button>
        <div className={styles.heading}>
          <h1 className={styles.title}>{title}</h1>
          {hint && <p className={styles.hint}>{hint}</p>}
        </div>
      </div>
      <div className={styles.tools}>
        {presence}
        {actions}
        <button
          type="button"
          onClick={toggle}
          className={styles.theme}
          aria-pressed={dark}
          aria-label="Dark mode"
          title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {dark ? <IconSun /> : <IconMoon />}
        </button>
        <button type="button" onClick={onJumpClick} className={styles.jump} aria-label="Go to a page (Ctrl+K)" aria-keyshortcuts="Control+K Meta+K">
          <IconSearch className={styles.jumpIcon} />
          <span className={styles.jumpText}>Go to…</span>
          <kbd className={styles.kbd}>Ctrl K</kbd>
        </button>
        <Link href="/" className={styles.viewSite} target="_blank">
          <span className={styles.viewSiteFull}>View </span>site ↗
        </Link>
      </div>
    </header>
  );
}
