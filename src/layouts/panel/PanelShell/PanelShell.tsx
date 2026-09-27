'use client';

import { useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import RequireRole from '@/features/auth/components/RequireRole';
import type { Role } from '@/types/entities';
import PanelSidebar, { type NavItem } from '../PanelSidebar';
import Topbar from '../Topbar';
import styles from './PanelShell.module.css';

// Shared chrome for the admin and instructor panels: role gate, sidebar
// (persistent rail on desktop, off-canvas on mobile), topbar and a
// scrollable content area. AdminShell / InstructorShell supply their own nav
// items, page-title resolver and optional sidebar footer.
interface PanelShellProps {
  role: Role;
  navItems: NavItem[];
  titleFor: (pathname: string) => string;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}

export default function PanelShell({ role, navItems, titleFor, sidebarFooter, children }: PanelShellProps) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
          <Topbar title={titleFor(pathname)} onMenuClick={() => setMobileNavOpen(true)} />
          <main className={styles.main}>{children}</main>
        </div>
      </div>
    </RequireRole>
  );
}
