'use client';

import type { ReactNode } from 'react';
import { IconCourses, IconDashboard, IconEducators, IconFile, IconTests, IconVideo } from '@/shared/ui/icons';
import PanelShell from '../PanelShell';
import type { NavItem } from '../PanelSidebar';

// The educator panel's pages. Courses, videos, files and mock tests join this list as they're built.
const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', path: '/educator', icon: IconDashboard, exact: true, hint: 'Your courses, with how many students each has and how its lessons are watched.' },
  { name: 'Courses', path: '/educator/courses', icon: IconCourses, hint: 'Write courses and submit them for review. An admin sets the price and publishes them.' },
  { name: 'Mock tests', path: '/educator/tests', icon: IconTests, hint: 'Write mock tests and submit them for review. An admin decides which series sells them.' },
  { name: 'Videos', path: '/educator/videos', icon: IconVideo, hint: 'Your lesson videos. Upload them here, then drag them onto lessons in your course editor.' },
  { name: 'PDFs', path: '/educator/files', icon: IconFile, hint: 'Your notes and slides. Students read them in the course and can’t download them.' },
  { name: 'Profile', path: '/educator/profile', icon: IconEducators, hint: 'Your name, photo and bio, as students see them on your courses.' },
];

function titleFor(pathname: string) {
  const page = NAV_ITEMS.find((n) => n.path === pathname);
  if (page) return page.name;
  if (pathname.endsWith('/analytics')) return 'Lesson analytics';
  if (pathname.startsWith('/educator/tests/')) return pathname.endsWith('/results') ? 'Test results' : 'Mock test';
  if (pathname === '/educator/courses/new') return 'New course';
  if (pathname.startsWith('/educator/courses/')) return 'Edit course';
  return 'Educator';
}
const hintFor = (pathname: string) => NAV_ITEMS.find((n) => n.path === pathname)?.hint;

// Educator panel chrome around every /educator page: the same shell as the admin panel, for the
// educator role, with their own short menu.
export default function EducatorShell({ children }: { children: ReactNode }) {
  return (
    <PanelShell role="educator" navItems={NAV_ITEMS} titleFor={titleFor} hintFor={hintFor}>
      {children}
    </PanelShell>
  );
}
