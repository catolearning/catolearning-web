'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { assets } from '@/assets/assets';
import { useAuth } from '@/features/auth';
import { IconDashboard, IconTests, type IconComponent } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import type { Role } from '@/shared/types';
import styles from './MobileBottomBar.module.css';

interface Tab {
  name: string;
  href: string;
  /** Asset path; panel tabs fall back to the dashboard icon. */
  icon?: string;
  /** Inline icon, for tabs with no asset. */
  Icon?: IconComponent;
}

const BASE_TABS: Tab[] = [
  { name: 'Home', href: '/', icon: assets.home_icon },
  { name: 'Courses', href: '/course-list', icon: assets.search_icon },
  { name: 'Tests', href: '/mock-tests', Icon: IconTests },
];

// Third tab mirrors the desktop navbar's role link (My Enrollments / Admin
// Panel) — signed-out visitors and students get the enrollments tab, admins
// get their panel instead.
const ROLE_TABS: Partial<Record<Role, Tab>> = {
  admin: { name: 'Admin', href: '/admin' },
};
const DEFAULT_TAB: Tab = { name: 'Learning', href: '/my-enrollments', icon: assets.my_course_icon };

// Mobile-only tab bar mirroring the desktop navbar's links, since those
// links get too cramped next to the logo on small screens.
const MobileBottomBar = () => {
  const pathname = usePathname();
  const { role } = useAuth();
  const [touchingHero, setTouchingHero] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const tabs = [...BASE_TABS, (role && ROLE_TABS[role]) || DEFAULT_TAB];

  // Hide the bar entirely while the hero's video is actually behind the
  // bar's own strip of the viewport — not just whenever the hero is
  // visible somewhere on screen — then reveal it (opaque white + border)
  // once the hero scrolls past it. Stays in the layout (visibility, not
  // display) so its own bounding rect keeps working for this check.
  useEffect(() => {
    const hero = document.getElementById('hero');
    const bar = barRef.current;
    if (!hero || !bar) {
      const id = requestAnimationFrame(() => setTouchingHero(false));
      return () => cancelAnimationFrame(id);
    }

    const checkOverlap = () => {
      const heroRect = hero.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      setTouchingHero(heroRect.bottom > barRect.top);
    };

    checkOverlap();
    window.addEventListener('scroll', checkOverlap, { passive: true });
    window.addEventListener('resize', checkOverlap);
    return () => {
      window.removeEventListener('scroll', checkOverlap);
      window.removeEventListener('resize', checkOverlap);
    };
  }, [pathname]);

  return (
    <nav
      ref={barRef}
      className={cx(styles.bar, touchingHero && styles.hidden)}
    >
      {tabs.map((tab) => {
        const isActive = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.name}
            href={tab.href}
            className={cx(styles.tab, isActive && styles.active)}
          >
            {tab.icon ? (
              <Image src={tab.icon} alt="" width={20} height={20} className={styles.icon} />
            ) : tab.Icon ? (
              <tab.Icon className={styles.icon} />
            ) : (
              <IconDashboard className={styles.icon} />
            )}
            {tab.name}
          </Link>
        );
      })}
    </nav>
  );
};

export default MobileBottomBar;
