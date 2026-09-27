'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/features/auth/authStore';
import { useSignInModal } from '@/features/auth/components/SignInModal';
import Logo from '@/shared/ui/Logo';
import cx from '@/shared/lib/cx';
import AvatarMenu from '../AvatarMenu';
import type { Role } from '@/types/entities';
import styles from './Navbar.module.css';

// What the primary nav link (next to the avatar) points to, once signed
// in — keyed by role.
const ROLE_LINKS: Record<Role, { href: string; label: string }> = {
  student: { href: '/my-enrollments', label: 'My Enrollments' },
  instructor: { href: '/instructor', label: 'Instructor Panel' },
  admin: { href: '/admin', label: 'Admin Panel' },
};

// Primary site nav, desktop only — "Courses" goes to the full catalog
// page, the rest are anchors into sections on the home page (works from
// any page since Link still navigates there first).
const NAV_LINKS = [
  { href: '/course-list', label: 'Courses' },
  { href: '/#testimonials', label: 'Testimonials' },
];

// Pages that get a plain white bar instead of the tinted home/course one.
const PLAIN_NAVBAR_PATHS = ['/course-list', '/player', '/my-enrollments', '/checkout'];

const Navbar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, signOut } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const isPlainNavbarPage = PLAIN_NAVBAR_PATHS.some((path) => pathname.includes(path));
  const roleLink = role ? ROLE_LINKS[role] : null;

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  return (
    <div className={cx(styles.navbar, isPlainNavbarPage && styles.plain)}>
      <Logo />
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
        {user && role ? (
          <AvatarMenu user={user} role={role} onSignOut={handleSignOut} />
        ) : (
          <button type="button" onClick={() => openSignIn()} className={styles.signIn}>
            Sign in
          </button>
        )}
      </div>
      {/* For Phone Screens — the primary links live in the bottom tab bar instead */}
      <div className={styles.accountMobile}>
        {user && role ? (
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
