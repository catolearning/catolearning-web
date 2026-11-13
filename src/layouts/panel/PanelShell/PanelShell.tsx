'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { RequireRole } from '@/features/auth';
import type { Role } from '@/shared/types';
import PanelSidebar, { type NavItem } from '../PanelSidebar';
import QuickJump from '../QuickJump';
import Topbar from '../Topbar';
import styles from './PanelShell.module.css';

// Panel chrome: role gate, sidebar (persistent rail on desktop, off-canvas
// on mobile), topbar and a scrollable content area. AdminShell supplies the
// nav items, page-title resolver and optional sidebar footer.
interface PanelShellProps {
  role: Role;
  navItems: NavItem[];
  titleFor: (pathname: string) => string;
  /** A line under the title saying what the page is for. */
  hintFor?: (pathname: string) => string | undefined;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}

export default function PanelShell({ role, navItems, titleFor, hintFor, sidebarFooter, children }: PanelShellProps) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const title = titleFor(pathname);

  // Ctrl/⌘+K opens the page jumper from anywhere in the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setJumpOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The tab says which admin page it is, so several open tabs can be told apart.
  useEffect(() => {
    document.title = `${title} · Admin · CatoLearning`;
  }, [title]);

  // Catches programmatic navigations (e.g. router.push after a save) that
  // don't go through the sidebar's own onNavigate close handler — adjusting
  // state during render (React's documented pattern for "reset on prop
  // change") instead of an effect, so it takes effect before paint.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileNavOpen(false);
  }

  return (
    <RequireRole role={role}>
      <div className={styles.shell}>
        <PanelSidebar
          navItems={navItems}
          footer={sidebarFooter}
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
        />
        <div className={styles.column}>
          <Topbar title={title} hint={hintFor?.(pathname)} onMenuClick={() => setMobileNavOpen(true)} onJumpClick={() => setJumpOpen(true)} />
          <main className={styles.main}>{children}</main>
        </div>
      </div>
      {jumpOpen && <QuickJump navItems={navItems} onClose={() => setJumpOpen(false)} />}
    </RequireRole>
  );
}
