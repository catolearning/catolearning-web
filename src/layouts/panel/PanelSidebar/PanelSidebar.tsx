'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/shared/ui/Logo';
import { IconClose, type IconComponent } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './PanelSidebar.module.css';

export interface NavItem {
  name: string;
  path: string;
  icon: IconComponent;
  // `exact` items only light up on their own path; the rest also match
  // nested routes (e.g. a course's edit page keeps "Courses" active).
  exact?: boolean;
  /** Heading the item is listed under; items without one come first, ungrouped. */
  group?: string;
  /** One line about the page, shown under its title. */
  hint?: string;
}

interface NavLinksProps {
  navItems: NavItem[];
  isActive: (path: string, exact?: boolean) => boolean;
  onNavigate?: () => void;
}

function NavLinks({ navItems, isActive, onNavigate }: NavLinksProps) {
  const groups: { name?: string; items: NavItem[] }[] = [];
  for (const item of navItems) {
    const last = groups[groups.length - 1];
    if (last && last.name === item.group) last.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  }
  return groups.map((g) => (
    <div key={g.name ?? 'main'} className={styles.group}>
      {g.name && <p className={styles.groupName}>{g.name}</p>}
      {g.items.map(({ name, path, icon: Icon, exact }) => (
        <Link
          key={path}
          href={path}
          onClick={onNavigate}
          aria-current={isActive(path, exact) ? 'page' : undefined}
          className={cx(styles.link, isActive(path, exact) && styles.active)}
        >
          <Icon className={styles.icon} />
          <span>{name}</span>
        </Link>
      ))}
    </div>
  ));
}

// Desktop gets a persistent rail; mobile gets none by default (full width
// for content) and this same nav slides in as an off-canvas overlay when
// the Topbar's hamburger button opens it.
interface PanelSidebarProps {
  navItems: NavItem[];
  footer?: ReactNode;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export default function PanelSidebar({ navItems, footer, mobileOpen, onMobileClose }: PanelSidebarProps) {
  const pathname = usePathname();
  // A prefix match on whole segments, so /admin/test-series never lights up a /admin/test page.
  const isActive = (path: string, exact?: boolean) => (exact ? pathname === path : pathname === path || pathname.startsWith(`${path}/`));

  return (
    <>
      <aside className={styles.rail}>
        <div className={styles.brand}>
          <Logo />
        </div>
        <nav className={styles.nav}>
          <NavLinks navItems={navItems} isActive={isActive} />
        </nav>
        {footer}
      </aside>

      {mobileOpen && (
        <div className={styles.overlay}>
          <div className={styles.backdrop} onClick={onMobileClose} />
          <aside className={styles.drawer}>
            <div className={styles.brand}>
              <Logo />
              <button type="button" onClick={onMobileClose} aria-label="Close menu" className={styles.close}>
                <IconClose />
              </button>
            </div>
            <nav className={cx(styles.nav, styles.scroll)}>
              <NavLinks navItems={navItems} isActive={isActive} onNavigate={onMobileClose} />
            </nav>
            {footer}
          </aside>
        </div>
      )}
    </>
  );
}
