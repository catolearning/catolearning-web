// Staff roles: what a limited admin may use in the admin panel, page by page. Shared by the
// server (which enforces it on every admin API call, src/server/permissions.ts) and the panel
// (sidebar, page gate, view-only mode), so the two can't disagree.
//
// Full admins (no staff role, and everyone in ADMIN_EMAILS) have no limits: their permissions are
// null. A staff role maps page keys to 'view' (look, don't change) or 'manage' (everything);
// a page it doesn't list is closed.

export type Access = 'view' | 'manage';
export type Permissions = Partial<Record<AdminPageKey, Access>>;

export const ADMIN_PAGES = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview', path: '/admin' },
  { key: 'courses', label: 'Courses', group: 'Content', path: '/admin/courses' },
  { key: 'bundles', label: 'Bundles', group: 'Content', path: '/admin/bundles' },
  { key: 'library', label: 'Video Library', group: 'Content', path: '/admin/library' },
  { key: 'files', label: 'File Library', group: 'Content', path: '/admin/files' },
  { key: 'study-materials', label: 'Study Materials', group: 'Content', path: '/admin/study-materials' },
  { key: 'mock-tests', label: 'Mock Tests', group: 'Mock tests', path: '/admin/mock-tests' },
  { key: 'test-series', label: 'Test Series', group: 'Mock tests', path: '/admin/test-series' },
  { key: 'live-tests', label: 'Live Mock Tests', group: 'Mock tests', path: '/admin/live-tests' },
  { key: 'live-series', label: 'Live Test Series', group: 'Mock tests', path: '/admin/live-series' },
  { key: 'students', label: 'Students', group: 'People', path: '/admin/students' },
  { key: 'enrollments', label: 'Enrollments', group: 'People', path: '/admin/enrollments' },
  { key: 'educators', label: 'Educators', group: 'People', path: '/admin/educators' },
  { key: 'colleges', label: 'Colleges', group: 'People', path: '/admin/colleges' },
  { key: 'payments', label: 'Payments', group: 'Sales', path: '/admin/payments' },
  { key: 'coupons', label: 'Coupons', group: 'Sales', path: '/admin/coupons' },
  { key: 'follow-ups', label: 'Follow-ups', group: 'Sales', path: '/admin/follow-ups' },
  { key: 'expenses', label: 'Expenses', group: 'Sales', path: '/admin/expenses' },
  { key: 'marketing', label: 'Marketing', group: 'Marketing', path: '/admin/marketing' },
  { key: 'campaigns', label: 'Campaigns', group: 'Marketing', path: '/admin/campaigns' },
  { key: 'messages', label: 'Messages', group: 'Marketing', path: '/admin/messages' },
  { key: 'email-templates', label: 'Email Templates', group: 'Marketing', path: '/admin/email-templates' },
  { key: 'testimonials', label: 'Testimonials', group: 'Marketing', path: '/admin/testimonials' },
  { key: 'about-page', label: 'About Page', group: 'Marketing', path: '/admin/about-page' },
  { key: 'server', label: 'Server', group: 'System', path: '/admin/server' },
  { key: 'bunny', label: 'Bunny', group: 'System', path: '/admin/bunny' },
  { key: 'activity', label: 'Activity', group: 'System', path: '/admin/activity' },
  { key: 'logs', label: 'Logs', group: 'System', path: '/admin/logs' },
  { key: 'tickets', label: 'Tickets', group: 'System', path: '/admin/tickets' },
  { key: 'bin', label: 'Bin', group: 'System', path: '/admin/bin' },
] as const;

export type AdminPageKey = (typeof ADMIN_PAGES)[number]['key'];

/** Staff and roles: full admins only, never grantable. */
export const STAFF_PATH = '/admin/admins';

const PAGE_KEYS = new Set<string>(ADMIN_PAGES.map((p) => p.key));
export const isPageKey = (key: string): key is AdminPageKey => PAGE_KEYS.has(key);

/** What the caller may do on a page: null permissions are a full admin's. */
export const accessTo = (permissions: Permissions | null | undefined, key: AdminPageKey): Access | null =>
  permissions === null ? 'manage' : (permissions?.[key] ?? null);

/** The admin page a panel path belongs to (the longest matching path), or 'staff' for Staff & roles. */
export function pageForPath(pathname: string): AdminPageKey | 'staff' | null {
  if (pathname === STAFF_PATH || pathname.startsWith(`${STAFF_PATH}/`)) return 'staff';
  let best: (typeof ADMIN_PAGES)[number] | null = null;
  for (const page of ADMIN_PAGES) {
    const match = page.path === '/admin' ? pathname === '/admin' : pathname === page.path || pathname.startsWith(`${page.path}/`);
    if (match && (!best || page.path.length > best.path.length)) best = page;
  }
  return best?.key ?? null;
}

/** Keeps only known pages and levels (a role saved before a page was removed, or bad input). */
export function cleanPermissions(value: unknown): Permissions {
  const out: Permissions = {};
  if (value && typeof value === 'object') {
    for (const [key, access] of Object.entries(value as Record<string, unknown>)) {
      if (isPageKey(key) && (access === 'view' || access === 'manage')) out[key] = access;
    }
  }
  return out;
}
