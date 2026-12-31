'use client';

import {
  IconAdmins,
  IconClock,
  IconDashboard,
  IconEdit,
  IconCourses,
  IconStudents,
  IconEducators,
  IconInfo,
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
  IconTicket,
  IconVideo,
  IconCalendar,
  IconCollege,
  IconHelp,
  IconLayers,
  IconNotes,
  IconReceipt,
  IconServer,
  IconSparkle,
  IconTemplate,
} from '@/shared/ui/icons';
import type { ReactNode } from 'react';
import PanelShell from '../PanelShell';
import YourRole from '../YourRole';
import type { NavItem } from '../PanelSidebar';
import { useAuth, ViewAsButton } from '@/features/auth';
import { HelpButton, visibleArticles } from '@/features/help';
import { ReportTicketButton } from '@/features/tickets';

// Grouped by job, so the 33 pages read as a few short lists, each with its own icon for the collapsed sidebar. `hint` is the line under each page's title.
const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', path: '/admin', icon: IconDashboard, exact: true, hint: 'Sales, students and what needs attention, at a glance.' },
  { group: 'Content', name: 'Courses', path: '/admin/courses', icon: IconCourses, hint: 'Courses, their lessons and prices. Filter by Waiting for review for educators’ submissions.' },
  { group: 'Content', name: 'Bundles', path: '/admin/bundles', icon: IconBundle, hint: 'Several courses sold together at one price.' },
  { group: 'Content', name: 'Video Library', path: '/admin/library', icon: IconVideo, hint: 'Upload and organize lesson videos (synced with Bunny Stream); share collections with educators and approve their uploads.' },
  { group: 'Content', name: 'File Library', path: '/admin/files', icon: IconFile, hint: 'The PDF notes and slides that study materials are made of.' },
  { group: 'Content', name: 'Study Materials', path: '/admin/study-materials', icon: IconNotes, hint: 'PDF notes sold like a course: sections of PDFs from the File Library, read only on the site.' },
  { group: 'Mock tests', name: 'Mock Tests', path: '/admin/mock-tests', icon: IconTests, hint: 'Write tests and their questions, or import them from a paper.' },
  { group: 'Mock tests', name: 'Test Series', path: '/admin/test-series', icon: IconLayers, hint: 'Group tests into series that students buy, like a course.' },
  { group: 'Mock tests', name: 'Live Mock Tests', path: '/admin/live-tests', icon: IconClock, hint: 'Hold a test at a set time for everyone, like the real exam.' },
  { group: 'Mock tests', name: 'Live Test Series', path: '/admin/live-series', icon: IconCalendar, hint: 'Sell a run of live tests (e.g. every Sunday) as one product.' },
  { group: 'People', name: 'Students', path: '/admin/students', icon: IconStudents, hint: 'Everyone who signed in, and what they bought.' },
  { group: 'People', name: 'Enrollments', path: '/admin/enrollments', icon: IconEnrollments, hint: 'Who has access to which course, and their progress.' },
  { group: 'People', name: 'Educators', path: '/admin/educators', icon: IconEducators, hint: 'Teacher profiles shown on courses.' },
  { group: 'People', name: 'Colleges', path: '/admin/colleges', icon: IconCollege, hint: 'Group students by college. Open a college to add its students (pick them or paste emails), or share its join link or QR code.' },
  { group: 'People', name: 'Staff & roles', path: '/admin/admins', icon: IconAdmins, hint: 'Who can open this panel, and which pages each role can use.' },
  { group: 'Sales', name: 'Payments', path: '/admin/payments', icon: IconPayments, hint: 'Every payment. Setting one to paid or refunded changes access.' },
  { group: 'Sales', name: 'Coupons', path: '/admin/coupons', icon: IconTag, hint: 'Discount codes and referral rewards.' },
  { group: 'Sales', name: 'Follow-ups', path: '/admin/follow-ups', icon: IconFollowUp, hint: 'Students who started a checkout but didn’t pay.' },
  { group: 'Sales', name: 'Expenses', path: '/admin/expenses', icon: IconReceipt, hint: 'What the platform spends, and profit after it.' },
  { group: 'Marketing', name: 'Marketing', path: '/admin/marketing', icon: IconChart, hint: 'Where sign-ups and sales come from.' },
  { group: 'Marketing', name: 'Campaigns', path: '/admin/campaigns', icon: IconCampaign, hint: 'Tracking links and QR codes for each ad or post, with their results.' },
  { group: 'Marketing', name: 'Messages', path: '/admin/messages', icon: IconMail, hint: 'Announcements to students, and every email and WhatsApp sent.' },
  { group: 'Marketing', name: 'Email Templates', path: '/admin/email-templates', icon: IconTemplate, hint: 'The wording of every email the site sends, with a live preview.' },
  { group: 'Marketing', name: 'Testimonials', path: '/admin/testimonials', icon: IconTestimonials, hint: 'Student quotes shown on the home page.' },
  { group: 'Marketing', name: 'About Page', path: '/admin/about-page', icon: IconInfo, hint: 'The public About us page: its heading, story, mission, teachers and the platform team.' },
  { group: 'System', name: 'Server', path: '/admin/server', icon: IconServer, hint: 'The VPS: memory, CPU, disk, backups and DigitalOcean graphs.' },
  { group: 'System', name: 'Bunny', path: '/admin/bunny', icon: IconVideo, hint: 'Video views and watch time, and the bunny.net bill and bandwidth.' },
  { group: 'System', name: 'Activity', path: '/admin/activity', icon: IconEdit, hint: 'Who changed what in this panel. Who is here now shows in the top bar.' },
  { group: 'System', name: 'Logs', path: '/admin/logs', icon: IconLogs, hint: 'Recent requests and errors, kept for 7 days.' },
  { group: 'System', name: 'Tickets', path: '/admin/tickets', icon: IconTicket, hint: 'Bug reports and feature requests, on a board from Backlog to Done.' },
  { group: 'System', name: 'Bin', path: '/admin/bin', icon: IconTrash, hint: 'Deleted items, restorable for 7 days.' },
  { group: 'System', name: 'AI assistant', path: '/admin/assistant', icon: IconSparkle, hint: 'Ask Claude or ChatGPT about this panel, and approve the changes they propose.' },
  { group: 'System', name: 'Help', path: '/admin/help', icon: IconHelp, hint: 'How to use each page of this panel. The ? in the top bar opens the page you’re on.' },
];

// Pages whose title differs from their menu name.
const PAGE_TITLES: Record<string, string> = { '/admin/follow-ups': 'Unfinished checkouts', '/admin/library/approvals': 'Upload approvals' };

function pageFor(pathname: string) {
  const base = '/' + pathname.split('/').filter(Boolean).slice(0, 2).join('/');
  return NAV_ITEMS.find((n) => n.path === pathname) ?? NAV_ITEMS.find((n) => n.path === base);
}

function titleFor(pathname: string) {
  const page = pageFor(pathname);
  return PAGE_TITLES[pathname] ?? (page ? (PAGE_TITLES[page.path] ?? page.name) : 'Admin');
}

// Only on the page itself, not on an editor below it.
const hintFor = (pathname: string) => NAV_ITEMS.find((n) => n.path === pathname)?.hint;

// Admin panel chrome: role gate, sidebar nav and topbar around every
// /admin page.
export default function AdminShell({ children }: { children: ReactNode }) {
  const { permissions } = useAuth();
  // Help articles for the page jumper (Ctrl/⌘+K), only those for pages the role opens.
  const helpItems: NavItem[] = visibleArticles(permissions).map((a) => ({ name: a.title, group: 'Help', path: `/admin/help/${a.slug}`, icon: IconInfo, hint: a.summary.replace(/\*\*/g, '') }));
  return (
    <PanelShell
      role="admin"
      navItems={NAV_ITEMS}
      titleFor={titleFor}
      hintFor={hintFor}
      sidebarFooter={<YourRole />}
      topbarActions={
        <>
          {/* See the site as a student would: drafts and admin tools hidden, read-only. */}
          <ViewAsButton />
          <HelpButton />
          <ReportTicketButton />
        </>
      }
      jumpExtras={helpItems}
    >
      {children}
    </PanelShell>
  );
}
