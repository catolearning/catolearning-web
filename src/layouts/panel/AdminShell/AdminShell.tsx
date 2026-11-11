'use client';

import {
  IconAdmins,
  IconDashboard,
  IconCourses,
  IconStudents,
  IconEducators,
  IconEnrollments,
  IconFile,
  IconLogs,
  IconPayments,
  IconTestimonials,
  IconTrash,
  IconTests,
  IconVideo,
} from '@/shared/ui/icons';
import type { ReactNode } from 'react';
import PanelShell from '../PanelShell';
import type { NavItem } from '../PanelSidebar';

const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', path: '/admin', icon: IconDashboard, exact: true },
  { name: 'Courses', path: '/admin/courses', icon: IconCourses },
  { name: 'Video Library', path: '/admin/library', icon: IconVideo },
  { name: 'File Library', path: '/admin/files', icon: IconFile },
  { name: 'Mock Tests', path: '/admin/mock-tests', icon: IconTests },
  { name: 'Students', path: '/admin/students', icon: IconStudents },
  { name: 'Educators', path: '/admin/educators', icon: IconEducators },
  { name: 'Enrollments', path: '/admin/enrollments', icon: IconEnrollments },
  { name: 'Payments', path: '/admin/payments', icon: IconPayments },
  { name: 'Testimonials', path: '/admin/testimonials', icon: IconTestimonials },
  { name: 'Admins', path: '/admin/admins', icon: IconAdmins },
  { name: 'Logs', path: '/admin/logs', icon: IconLogs },
  { name: 'Bin', path: '/admin/bin', icon: IconTrash },
];

const PAGE_TITLES: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/courses': 'Courses',
  '/admin/library': 'Video Library',
  '/admin/files': 'File Library',
  '/admin/mock-tests': 'Mock Tests',
  '/admin/students': 'Students',
  '/admin/educators': 'Educators',
  '/admin/enrollments': 'Enrollments',
  '/admin/payments': 'Payments',
  '/admin/testimonials': 'Testimonials',
  '/admin/admins': 'Admins',
  '/admin/logs': 'Logs',
  '/admin/bin': 'Bin',
};

function titleFor(pathname: string) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  const base = '/' + pathname.split('/').filter(Boolean).slice(0, 2).join('/');
  return PAGE_TITLES[base] || 'Admin';
}

// Admin panel chrome: role gate, sidebar nav and topbar around every
// /admin page.
export default function AdminShell({ children }: { children: ReactNode }) {
  return (
    <PanelShell role="admin" navItems={NAV_ITEMS} titleFor={titleFor}>
      {children}
    </PanelShell>
  );
}
