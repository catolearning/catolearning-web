'use client';

import {
  IconAdmins,
  IconDashboard,
  IconCourses,
  IconStudents,
  IconEducators,
  IconEnrollments,
  IconFile,
  IconFollowUp,
  IconMail,
  IconBundle,
  IconCampaign,
  IconChart,
  IconLogs,
  IconPayments,
  IconTag,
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
  { name: 'Bundles', path: '/admin/bundles', icon: IconBundle },
  { name: 'Video Library', path: '/admin/library', icon: IconVideo },
  { name: 'File Library', path: '/admin/files', icon: IconFile },
  { name: 'Mock Tests', path: '/admin/mock-tests', icon: IconTests },
  { name: 'Students', path: '/admin/students', icon: IconStudents },
  { name: 'Educators', path: '/admin/educators', icon: IconEducators },
  { name: 'Enrollments', path: '/admin/enrollments', icon: IconEnrollments },
  { name: 'Payments', path: '/admin/payments', icon: IconPayments },
  { name: 'Coupons', path: '/admin/coupons', icon: IconTag },
  { name: 'Campaigns', path: '/admin/campaigns', icon: IconCampaign },
  { name: 'Marketing', path: '/admin/marketing', icon: IconChart },
  { name: 'Follow-ups', path: '/admin/follow-ups', icon: IconFollowUp },
  { name: 'Messages', path: '/admin/messages', icon: IconMail },
  { name: 'Testimonials', path: '/admin/testimonials', icon: IconTestimonials },
  { name: 'Admins', path: '/admin/admins', icon: IconAdmins },
  { name: 'Logs', path: '/admin/logs', icon: IconLogs },
  { name: 'Bin', path: '/admin/bin', icon: IconTrash },
];

const PAGE_TITLES: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/courses': 'Courses',
  '/admin/bundles': 'Bundles',
  '/admin/library': 'Video Library',
  '/admin/files': 'File Library',
  '/admin/mock-tests': 'Mock Tests',
  '/admin/students': 'Students',
  '/admin/educators': 'Educators',
  '/admin/enrollments': 'Enrollments',
  '/admin/payments': 'Payments',
  '/admin/coupons': 'Coupons',
  '/admin/campaigns': 'Campaigns',
  '/admin/marketing': 'Marketing',
  '/admin/follow-ups': 'Unfinished checkouts',
  '/admin/messages': 'Messages',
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
