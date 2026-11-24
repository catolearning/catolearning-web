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
  student: { href: '/my-enrollments', label: 'My learning' },
  admin: { href: '/admin', label: 'Admin Panel' },
  educator: { href: '/educator', label: 'Educator Panel' },
};

// Primary site nav on wide screens — "Courses" goes to the full catalog
// page; the logo is the way home, so there's no Home link. Phones keep only About us and Contact us here (MOBILE_LINKS; the rest are in the bottom tab bar); Courses, Tests and Notes (study materials) are in the bottom tab bar. Anchors into home page sections (e.g. '/#testimonials') work from
// any page since Link still navigates there first; Testimonials is left
// out while there are none to show.
const NAV_LINKS = [
  { href: '/course-list', label: 'Courses' },
  { href: '/mock-tests', label: 'Mock tests' },
  { href: '/study-materials', label: 'Study materials' },
  { href: '/about', label: 'About us' },
  { href: '/contact', label: 'Contact us' },
];

// Phones: only these sit in the top bar, centred (Home, Courses, Tests and Notes are in the bottom tab bar).
const MOBILE_LINKS = [
  { href: '/about', label: 'About us' },
  { href: '/contact', label: 'Contact us' },
];

// Pages that get a plain white bar instead of the tinted home/course one.
// The mock test pages have the course list's cyan wash, so they keep the tinted bar.
// Pages that open with the blue heading band (AboutView, PolicyPage).
const BLUE_BAND_PATHS = ['/about', '/contact', '/terms', '/privacy', '/refund-policy', '/testimonials'];

const PLAIN_NAVBAR_PATHS = ['/my-enrollments', '/checkout', '/test-results'];

const Navbar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, isReady, signOut } = useAuth();
  const { open: openSignIn } = useSignInModal();
  // On the home page the bar floats, transparent, over the hero's video; on About and the policy pages, over their blue band.
  const onBlue = BLUE_BAND_PATHS.includes(pathname);
  const overHero = pathname === '/' || onBlue;
  const isPlainNavbarPage = PLAIN_NAVBAR_PATHS.some((path) => pathname.includes(path));
  const roleLink = role ? ROLE_LINKS[role] : null;

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  return (
    <div className={cx(styles.navbar, isPlainNavbarPage && styles.plain, overHero && styles.overHero, onBlue && styles.onBlue)}>
      <Logo variant={overHero ? 'inverse' : 'light'} className={styles.brand} />
      {/* flex: 1 splits the remaining space evenly on either side of the
          links, so they center within the Logo/account gap rather than
          needing (fragile) absolute positioning against the whole bar. */}
      <nav className={styles.links}>
        {NAV_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={cx(styles.link, pathname === link.href && styles.current)} aria-current={pathname === link.href ? 'page' : undefined}>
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
      {/* For Phone Screens — the primary links live in the bottom tab bar instead; About and Contact have no tab, so they sit here, centred */}
      <nav className={styles.linksMobile} aria-label="More pages">
        {MOBILE_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={cx(styles.linkMobile, pathname === link.href && styles.current)} aria-current={pathname === link.href ? 'page' : undefined}>
            {link.label}
          </Link>
        ))}
      </nav>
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
