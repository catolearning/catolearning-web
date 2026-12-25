'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PresenceAvatars, SamePageNotice, usePresence } from '@/features/activity';
import { RequireRole, useAuth } from '@/features/auth';
import { PageAccessProvider } from '@/shared/lib/pageAccess';
import { accessTo, pageForPath, type Permissions } from '@/shared/permissions';
import type { Role } from '@/shared/types';
import PanelSidebar, { type NavItem } from '../PanelSidebar';
import QuickJump from '../QuickJump';
import Topbar from '../Topbar';
import { useApplyPanelTheme, usePanelTheme } from '../panelTheme';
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
  /** More top bar buttons (the admin panel's Help and Report a bug). */
  topbarActions?: ReactNode;
  /** More for the page jumper to find once something is typed (Help articles). */
  jumpExtras?: NavItem[];
  children: ReactNode;
}

// Open to everyone in the panel, whatever their role: Help lists only articles for pages their role
// opens, and the Claude assistant shows each admin their own connections and proposals (what those may
// do is checked against the role on the server). Never marked view only.
const OPEN_PATHS = ['/admin/help', '/admin/assistant'];

/** What the signed-in admin may do at a panel path: null when it's closed to them. */
function accessAt(permissions: Permissions | null, path: string) {
  if (OPEN_PATHS.some((open) => path === open || path.startsWith(`${open}/`))) return 'manage' as const;
  const page = pageForPath(path);
  if (permissions === null) return 'manage' as const;
  if (page === 'staff') return null;
  return page ? accessTo(permissions, page) : null;
}

export default function PanelShell({ role, navItems: allNavItems, titleFor, hintFor, sidebarFooter, topbarActions, jumpExtras, children }: PanelShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { permissions, role: myRole } = useAuth();
  // Staff roles and presence belong to the admin panel; the educator panel is all theirs.
  const isAdminPanel = role === 'admin';
  // A staff role sees only its pages; the server refuses the rest anyway.
  const navItems = isAdminPanel ? allNavItems.filter((item) => accessAt(permissions, item.path) != null) : allNavItems;
  const access = isAdminPanel ? accessAt(permissions, pathname) : 'manage';
  // Staff without the Dashboard start on their first page instead.
  const landing = isAdminPanel && pathname === '/admin' && access == null ? navItems[0]?.path : undefined;
  useEffect(() => {
    if (landing) router.replace(landing);
  }, [landing, router]);
  // Light or dark (the top bar's button), on <html> while the panel is open.
  useApplyPanelTheme(usePanelTheme().theme);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const title = titleFor(pathname);
  // Who else is in the panel now, and on which page (this tab reports in too).
  const { people } = usePresence(pathname, isAdminPanel && myRole === 'admin');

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
    document.title = `${title} · ${isAdminPanel ? 'Admin' : 'Educator'} · catolearning`;
  }, [title, isAdminPanel]);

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
          <Topbar
            title={title}
            hint={hintFor?.(pathname)}
            onMenuClick={() => setMobileNavOpen(true)}
            onJumpClick={() => setJumpOpen(true)}
            presence={<PresenceAvatars people={people} titleFor={titleFor} />}
            actions={topbarActions}
          />
          <main className={styles.main}>
            {access == null ? (
              landing ? null : (
                <p className={styles.noAccess}>Your role doesn&apos;t include this page. Ask a full admin if you need it.</p>
              )
            ) : (
              <PageAccessProvider value={access}>
                {access === 'view' && <p className={styles.viewOnly}>View only: your role can look at this page but not change anything.</p>}
                <SamePageNotice people={people} path={pathname} />
                {children}
              </PageAccessProvider>
            )}
          </main>
        </div>
      </div>
      {jumpOpen && <QuickJump navItems={navItems} extras={jumpExtras} onClose={() => setJumpOpen(false)} />}
    </RequireRole>
  );
}
