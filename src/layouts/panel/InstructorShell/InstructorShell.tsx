'use client';

import EducatorFooter from '@/features/people/components/EducatorFooter';
import { IconDashboard, IconCourses, IconVideo, IconStudents } from '@/shared/ui/icons';
import type { ReactNode } from 'react';
import PanelShell from '../PanelShell';
import type { NavItem } from '../PanelSidebar';

// "My Courses" is a startsWith match so it also lights up while adding or
// editing a course — there's no separate "Add Course" nav entry, that
// lives as a button on the My Courses page itself.
const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', path: '/instructor', icon: IconDashboard, exact: true },
  { name: 'My Courses', path: '/instructor/courses', icon: IconCourses },
  { name: 'Video Library', path: '/instructor/library', icon: IconVideo },
  { name: 'Students', path: '/instructor/students', icon: IconStudents, exact: true },
];

const PAGE_TITLES: Record<string, string> = {
  '/instructor': 'Dashboard',
  '/instructor/courses': 'My Courses',
  '/instructor/courses/new': 'Add Course',
  '/instructor/library': 'Video Library',
  '/instructor/students': 'Students',
};

function titleFor(pathname: string) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith('/instructor/courses')) return 'Edit Course';
  if (pathname.startsWith('/instructor/library')) return 'Video Library';
  return 'Instructor';
}

// Instructor panel chrome: same shell as the admin panel, scoped nav, plus
// a sidebar footer naming the signed-in educator.
export default function InstructorShell({ children }: { children: ReactNode }) {
  return (
    <PanelShell role="instructor" navItems={NAV_ITEMS} titleFor={titleFor} sidebarFooter={<EducatorFooter />}>
      {children}
    </PanelShell>
  );
}
