'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { assets } from '@/assets/assets';
import { useAuth } from '@/features/auth';
import { IconCourses, IconDashboard, IconFile, IconTests, type IconComponent } from '@/shared/ui/icons';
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
  { name: 'Courses', href: '/course-list', Icon: IconCourses },
  { name: 'Mock tests', href: '/mock-tests', Icon: IconTests },
  { name: 'Materials', href: '/study-materials', Icon: IconFile },
];

// Third tab mirrors the desktop navbar's role link (My Enrollments / Admin
// Panel) — signed-out visitors and students get the enrollments tab, admins
// get their panel instead.
const ROLE_TABS: Partial<Record<Role, Tab>> = {
  admin: { name: 'Admin', href: '/admin' },
  educator: { name: 'Teach', href: '/educator' },
};
const DEFAULT_TAB: Tab = { name: 'My learning', href: '/my-enrollments', icon: assets.my_course_icon };

// Mobile-only tab bar mirroring the desktop navbar's links, since those
// links get too cramped next to the logo on small screens.
const MobileBottomBar = () => {
  const pathname = usePathname();
  const { role } = useAuth();
  const [touchingHero, setTouchingHero] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const tabs = [...BASE_TABS, (role && ROLE_TABS[role]) || DEFAULT_TAB];

  // The home hero fills the whole screen, so the bar stays out of the way
  // (slid off the bottom) while the hero is behind the bar's strip of the
  // screen, and slides up once the visitor scrolls the hero past it.
  // Measured against the screen's bottom edge, not the bar's own rect,
  // which moves while it slides.
  useEffect(() => {
    const hero = document.getElementById('hero');
    const bar = barRef.current;
    if (!hero || !bar) {
      document.documentElement.removeAttribute('data-tab-bar-hidden');
      const id = requestAnimationFrame(() => setTouchingHero(false));
      return () => cancelAnimationFrame(id);
    }

    const checkOverlap = () => {
      const heroRect = hero.getBoundingClientRect();
      const hidden = heroRect.bottom > window.innerHeight - bar.offsetHeight;
      setTouchingHero(hidden);
      // The WhatsApp button follows the bar out of the way (html[data-tab-bar-hidden]).
      document.documentElement.toggleAttribute('data-tab-bar-hidden', hidden);
    };

    checkOverlap();
    window.addEventListener('scroll', checkOverlap, { passive: true });
    window.addEventListener('resize', checkOverlap);
    return () => {
      window.removeEventListener('scroll', checkOverlap);
      window.removeEventListener('resize', checkOverlap);
      document.documentElement.removeAttribute('data-tab-bar-hidden');
    };
  }, [pathname]);

  return (
    <nav
      ref={barRef}
      aria-label="Main"
      className={cx(styles.bar, touchingHero && styles.hidden)}
    >
      {tabs.map((tab) => {
        const isActive = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.name}
            href={tab.href}
            className={cx(styles.tab, isActive && styles.active)}
            aria-current={isActive ? 'page' : undefined}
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
