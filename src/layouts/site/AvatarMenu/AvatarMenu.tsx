'use client';

import Image from 'next/image';
import { useState } from 'react';
import cx from '@/shared/lib/cx';
import type { Role, User } from '@/shared/types';
import styles from './AvatarMenu.module.css';

// Avatar + dropdown (name, role, Sign out) — shared between the desktop
// and mobile navbar layouts so sign-out is reachable from both, just at
// two different avatar sizes (size: md | sm). A soft ring pulsing out from
// the photo is what signals it's a menu trigger.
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
        aria-label={`Account menu for ${user.name}`}
        className={cx(styles.trigger, styles[size])}
      >
        <span className={styles.pulse} aria-hidden="true" />
        <Image src={user.imageUrl} alt="" width={140} height={140} className={styles.avatar} />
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
