'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { PresenceEntry } from '@/features/activity/types';
import cx from '@/shared/lib/cx';
import styles from './PresenceAvatars.module.css';

const SHOWN = 3;

const initials = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

export function Avatar({ person, size = 28, className }: { person: Pick<PresenceEntry, 'name' | 'image'>; size?: number; className?: string }) {
  return person.image ? (
    <Image src={person.image} alt="" width={size} height={size} className={cx(styles.avatar, className)} />
  ) : (
    <span className={cx(styles.avatar, styles.initials, className)} style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initials(person.name)}
    </span>
  );
}

/**
 * Everyone in the panel now, you first, as a stack of faces in the top bar (a dot on anyone typing in
 * a form). It opens a list of who's where, each linking to their page.
 */
export default function PresenceAvatars({ people, titleFor }: { people: PresenceEntry[]; titleFor: (path: string) => string }) {
  const others = people.filter((p) => !p.isYou);
  // You first, so your own face is always there; then everyone else.
  const everyone = [...people.filter((p) => p.isYou), ...others];
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Closes on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!everyone.length) return null;
  const editing = others.filter((p) => p.editing).length;
  return (
    <div className={styles.wrap} ref={box}>
      <button
        type="button"
        className={styles.stack}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={
          others.length
            ? `You and ${others.length} other ${others.length === 1 ? 'admin' : 'admins'} in the panel now${editing ? `, ${editing} editing` : ''}`
            : 'Only you in the panel now'
        }
      >
        {everyone.slice(0, SHOWN).map((p) => (
          <span key={p.userId} className={styles.face} title={`${p.isYou ? 'You' : p.name}: ${p.editing ? 'editing' : 'viewing'} ${titleFor(p.path)}`}>
            <Avatar person={p} />
            <span className={cx(styles.dot, p.editing && styles.dotEditing)} aria-hidden="true" />
          </span>
        ))}
        {everyone.length > SHOWN && <span className={cx(styles.avatar, styles.more)}>+{everyone.length - SHOWN}</span>}
      </button>
      {open && (
        <div className={styles.panel} role="dialog" aria-label="Who's in the panel now">
          <p className={styles.panelTitle}>In the panel now</p>
          <ul className={styles.list}>
            {everyone.map((p) => (
              <li key={p.userId}>
                <Link href={p.path} className={styles.person} onClick={() => setOpen(false)}>
                  <Avatar person={p} size={32} />
                  <span className={styles.who}>
                    <span className={styles.name}>
                      {p.name}
                      {p.isYou && <span className={styles.you}> (you)</span>}
                    </span>
                    <span className={styles.where}>
                      <span className={cx(styles.state, p.editing && styles.stateEditing)}>{p.editing ? 'Editing' : 'Viewing'}</span> {titleFor(p.path)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {!others.length && <p className={styles.alone}>No one else is in the panel right now.</p>}
        </div>
      )}
    </div>
  );
}
