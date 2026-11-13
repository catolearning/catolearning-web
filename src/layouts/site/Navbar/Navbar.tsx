'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, useSignInModal } from '@/features/auth';
import Logo from '@/shared/ui/Logo';
import cx from '@/shared/lib/cx';
import AvatarMenu from '../AvatarMenu';
import type { Role } from '@/shared/types';
import styles from './Navbar.module.css';

// What the primary nav link (next to the avatar) points to, once signed
// in — keyed by role.
const ROLE_LINKS: Record<Role, { href: string; label: string }> = {
  student: { href: '/my-enrollments', label: 'My Enrollments' },
  admin: { href: '/admin', label: 'Admin Panel' },
};

// Primary site nav, desktop only — "Courses" goes to the full catalog
// page. Anchors into home page sections (e.g. '/#testimonials') work from
// any page since Link still navigates there first; Testimonials is left
// out while there are none to show.
const NAV_LINKS = [
  { href: '/course-list', label: 'Courses' },
  { href: '/mock-tests', label: 'Mock Tests' },
];

// Pages that get a plain white bar instead of the tinted home/course one.
const PLAIN_NAVBAR_PATHS = ['/my-enrollments', '/checkout', '/mock-tests', '/test-results'];

const Navbar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, isReady, signOut } = useAuth();
  const { open: openSignIn } = useSignInModal();
  // On the home page the bar floats, transparent, over the hero's video.
  const overHero = pathname === '/';
  // The mock tests list has the course list's cyan wash, so it keeps the tinted bar; a test's own page stays plain.
  const isPlainNavbarPage = pathname !== '/mock-tests' && PLAIN_NAVBAR_PATHS.some((path) => pathname.includes(path));
  const roleLink = role ? ROLE_LINKS[role] : null;

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  return (
    <div className={cx(styles.navbar, isPlainNavbarPage && styles.plain, overHero && styles.overHero)}>
      <Logo variant={overHero ? 'inverse' : 'light'} />
      {/* flex: 1 splits the remaining space evenly on either side of the
          links, so they center within the Logo/account gap rather than
          needing (fragile) absolute positioning against the whole bar. */}
      <nav className={styles.links}>
        {NAV_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={styles.link}>
            {link.label}
          </Link>
        ))}
      </nav>
      <div className={styles.account}>
        {roleLink && <Link href={roleLink.href}>{roleLink.label}</Link>}
        {/* Until the session is known (the server-rendered page and the first moments after a reload)
            show neither, so signed-in users never see "Sign in" flash before their avatar. */}
        {!isReady ? (
          <span className={styles.accountPending} aria-hidden="true" />
        ) : user && role ? (
          <AvatarMenu user={user} role={role} onSignOut={handleSignOut} />
        ) : (
          <button type="button" onClick={() => openSignIn()} className={styles.signIn}>
            Sign in
          </button>
        )}
      </div>
      {/* For Phone Screens — the primary links live in the bottom tab bar instead */}
      <div className={styles.accountMobile}>
        {!isReady ? (
          <span className={cx(styles.accountPending, styles.accountPendingMobile)} aria-hidden="true" />
        ) : user && role ? (
          <AvatarMenu user={user} role={role} size="sm" onSignOut={handleSignOut} />
        ) : (
          <button type="button" onClick={() => openSignIn()} className={cx(styles.signIn, styles.signInMobile)}>
            Sign in
          </button>
        )}
      </div>
    </div>
  );
};

export default Navbar;
