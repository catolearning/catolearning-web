'use client';

import { useRouter } from 'next/navigation';
import { useState, type KeyboardEvent } from 'react';
import cx from '@/shared/lib/cx';
import Modal from '@/shared/ui/Modal';
import { IconSearch } from '@/shared/ui/icons';
import type { NavItem } from '../PanelSidebar';
import styles from './QuickJump.module.css';
import { LAYER } from '@/shared/lib/layers';

// Ctrl/⌘+K: type a few letters of any page (or what it's for) and press Enter.
export default function QuickJump({ navItems, extras = [], onClose }: { navItems: NavItem[]; extras?: NavItem[]; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = navItems.filter((n) => words.every((w) => `${n.name} ${n.group ?? ''} ${n.hint ?? ''}`.toLowerCase().includes(w)));
  // Name matches first, then ones found only through their description.
  const pages = [...matches].sort((a, b) => Number(!words.every((w) => a.name.toLowerCase().includes(w))) - Number(!words.every((w) => b.name.toLowerCase().includes(w))));
  // Extras (Help articles) only once something is typed, after the pages, so the list starts as pages only.
  const extraMatches = words.length ? extras.filter((n) => words.every((w) => `${n.name} ${n.group ?? ''} ${n.hint ?? ''}`.toLowerCase().includes(w))) : [];
  const shown = [...pages, ...extraMatches];
  const current = Math.min(index, Math.max(shown.length - 1, 0));

  const go = (item: NavItem | undefined) => {
    if (!item) return;
    router.push(item.path);
    onClose();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const by = e.key === 'ArrowDown' ? 1 : -1;
      setIndex((current + by + shown.length) % Math.max(shown.length, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(shown[current]);
    }
  };

  return (
    <Modal onClose={onClose} zIndex={LAYER.palette} className={styles.panel}>
      <div className={styles.searchRow}>
        <IconSearch className={styles.searchIcon} />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Go to a page… e.g. payments, coupons, bin"
          aria-label="Go to a page"
          role="combobox"
          aria-expanded="true"
          aria-controls="quick-jump-list"
          aria-activedescendant={shown[current] ? `qj-${current}` : undefined}
          className={styles.input}
        />
        <kbd className={styles.kbd}>Esc</kbd>
      </div>
      <ul id="quick-jump-list" role="listbox" className={styles.list}>
        {!shown.length && <li className={styles.empty}>No page matches “{query.trim()}”.</li>}
        {shown.map((item, i) => {
          const Icon = item.icon;
          return (
            <li
              key={item.path}
              id={`qj-${i}`}
              role="option"
              aria-selected={i === current}
              className={cx(styles.option, i === current && styles.optionOn)}
              onMouseMove={() => setIndex(i)}
              onClick={() => go(item)}
            >
              <Icon className={styles.icon} />
              <span className={styles.text}>
                <span className={styles.name}>
                  {item.name}
                  {item.group && <span className={styles.group}>{item.group}</span>}
                </span>
                {item.hint && <span className={styles.hint}>{item.hint}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.footer}>
        <kbd className={styles.kbd}>↑</kbd> <kbd className={styles.kbd}>↓</kbd> to move · <kbd className={styles.kbd}>Enter</kbd> to open
      </p>
    </Modal>
  );
}
