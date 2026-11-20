'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/shared/ui/Logo';
import { IconChevronLeft, IconClose, type IconComponent } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import useEscape from '@/shared/lib/useEscape';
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
  /** Icons only: each link's name is its tooltip (and stays for screen readers). */
  collapsed?: boolean;
}

// The rail's collapsed state, remembered in this browser and shared by every mounted sidebar.
const COLLAPSED_KEY = 'panel:sidebar-collapsed';
const listeners = new Set<() => void>();
const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
};
const setCollapsed = (on: boolean) => {
  try {
    if (on) localStorage.setItem(COLLAPSED_KEY, '1');
    else localStorage.removeItem(COLLAPSED_KEY);
  } catch {}
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
// Server render: expanded (the saved choice applies on the client).
const useCollapsed = () => useSyncExternalStore(subscribe, readCollapsed, () => false);

function NavLinks({ navItems, isActive, onNavigate, collapsed }: NavLinksProps) {
  const groups: { name?: string; items: NavItem[] }[] = [];
  for (const item of navItems) {
    const last = groups[groups.length - 1];
    if (last && last.name === item.group) last.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  }
  return groups.map((g) => (
    <div key={g.name ?? 'main'} className={styles.group}>
      {g.name && !collapsed && <p className={styles.groupName}>{g.name}</p>}
      {g.items.map(({ name, path, icon: Icon, exact }) => (
        <Link
          key={path}
          href={path}
          onClick={onNavigate}
          aria-current={isActive(path, exact) ? 'page' : undefined}
          className={cx(styles.link, isActive(path, exact) && styles.active)}
          title={collapsed ? name : undefined}
        >
          <Icon className={styles.icon} />
          <span className={collapsed ? 'sr-only' : undefined}>{name}</span>
        </Link>
      ))}
    </div>
  ));
}

// Desktop gets a persistent rail, which collapses to icons (the button at its top, remembered per
// browser) for more room; mobile gets none by default (full width for content) and this same nav
// slides in as an off-canvas overlay when the Topbar's hamburger button opens it.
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
  const collapsed = useCollapsed();
  // The phone menu is a dialog: Escape closes it, and focus starts on its close button.
  useEscape(onMobileClose, mobileOpen);

  return (
    <>
      <aside className={cx(styles.rail, collapsed && styles.collapsed)}>
        <div className={styles.brand}>
          {!collapsed && <Logo />}
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <IconChevronLeft className={styles.toggleIcon} />
          </button>
        </div>
        <nav className={styles.nav}>
          <NavLinks navItems={navItems} isActive={isActive} collapsed={collapsed} />
        </nav>
        {!collapsed && footer}
      </aside>

      {mobileOpen && (
        <div className={styles.overlay}>
          <div className={styles.backdrop} onClick={onMobileClose} />
          <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Menu">
            <div className={styles.brand}>
              <Logo />
              <button type="button" onClick={onMobileClose} aria-label="Close menu" className={styles.close} autoFocus>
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
