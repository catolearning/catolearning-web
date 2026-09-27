'use client';

import Image from 'next/image';
import { useState } from 'react';
import cx from '@/shared/lib/cx';
import type { Role, User } from '@/types/entities';
import styles from './AvatarMenu.module.css';

// Avatar + dropdown (name, role, Sign out) — shared between the desktop
// and mobile navbar layouts so sign-out is reachable from both, just at
// two different avatar sizes (size: md | sm). A plain chevron next to the
// avatar is what signals it's a menu trigger, rather than decorating the
// photo itself.
interface AvatarMenuProps {
  user: User;
  role: Role;
  size?: 'md' | 'sm';
  onSignOut: () => void;
}

export default function AvatarMenu({ user, role, size = 'md', onSignOut }: AvatarMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.root}>
      <button
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        onBlur={() => setTimeout(() => setMenuOpen(false), 150)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className={styles.trigger}
      >
        <Image src={user.imageUrl} alt={user.name} width={140} height={140} className={cx(styles.avatar, styles[size])} />
        <svg viewBox="0 0 20 20" fill="currentColor" className={styles.chevron} aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {menuOpen && (
        <div className={styles.menu}>
          <div className={styles.identity}>
            <p className={styles.name}>{user.name}</p>
            <p className={styles.role}>{role}</p>
          </div>
          <button type="button" onClick={onSignOut} className={styles.signOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
