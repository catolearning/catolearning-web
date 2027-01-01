import 'server-only';
import { ApiError } from '@/api/errors';
import { ADMIN_PAGES, accessTo, type AdminPageKey, type Permissions } from '@/shared/permissions';

// Which admin page each admin API belongs to, for limited admins (staff roles). Checked in route()
// for every call to a route that admits admins. Reading (GET) needs at least "view" on one of the
// `read` pages, which include the pages that show that data in a picker (e.g. the student list on
// the Payments form); anything else needs "manage" on the `write` page. An API not listed here is
// for full admins only, so a new admin route stays closed to staff until it's added.

type Rule = {
  path: RegExp;
  /** Pages whose viewers may read it; 'any' for catalogue data every staff page uses (course lists…). */
  read: AdminPageKey[] | 'any' | null;
  /** The page whose managers may change it; 'any' for shared tools (image uploads); null: full admins only. */
  write: AdminPageKey | 'any' | null;
  /** Its viewers may write too (e.g. comment on a ticket they can only read). */
  viewersWrite?: boolean;
};

const r = (path: string, read: Rule['read'], write: Rule['write'], viewersWrite = false): Rule => ({
  // "/api/x" matches it and anything under it; ":id" matches one segment.
  path: new RegExp(`^${path.replace(/:[a-z]+/gi, '[^/]+')}(/|$)`),
  read,
  write,
  viewersWrite,
});

// Most specific first.
const RULES: Rule[] = [
  // Staff and roles are never grantable.
  r('/api/admins', null, null),
  r('/api/staff-roles', null, null),

  // Any admin may see the site as a student; seeing it as a particular student is full admins only (checked in the route).
  r('/api/view-as', 'any', 'any'),
  // The Claude assistant: each admin's own connections and proposals (the routes check whose). What a
  // proposal does is checked against the role again, action by action, when it's made and when it runs, so
  // view-only staff may connect Claude to read, and reject or disconnect.
  r('/api/assistant', 'any', 'any', true),
  r('/api/dashboard/admin', ['dashboard'], null),
  r('/api/announcement', 'any', 'dashboard'),
  r('/api/home-videos', 'any', 'dashboard'),
  r('/api/system/alerts', ['dashboard', 'server', 'bunny'], null),
  r('/api/system/bunny', ['bunny'], null),
  r('/api/system', ['server'], null),

  r('/api/courses/:id/analytics', ['courses'], null),
  r('/api/courses', 'any', 'courses'),
  r('/api/bundles', 'any', 'bundles'),
  r('/api/study-materials', 'any', 'study-materials'),
  // Educators' uploads waiting for approval (videos for the Video Library page, PDFs for the File Library).
  r('/api/library-approvals', ['library', 'files'], null),
  r('/api/libraries', ['library', 'courses'], 'library'),
  r('/api/videos', ['library', 'courses'], 'library'),
  r('/api/file-collections', ['files', 'courses'], 'files'),
  r('/api/file-library', ['files', 'courses'], 'files'),
  r('/api/files', ['files', 'courses'], 'files'),

  r('/api/mock-tests/:id/attempts', ['mock-tests', 'live-tests'], null),
  r('/api/mock-tests', 'any', 'mock-tests'),
  r('/api/test-series', 'any', 'test-series'),
  r('/api/live-tests', 'any', 'live-tests'),
  r('/api/live-series', 'any', 'live-series'),

  r('/api/students', ['students', 'enrollments', 'payments', 'follow-ups'], 'students'),
  r('/api/enrollments', ['enrollments', 'students'], 'enrollments'),
  r('/api/educators', 'any', 'educators'),
  // Looking at an educator's panel (?as=), read only.
  r('/api/educator', ['educators'], 'educators'),
  r('/api/colleges', ['colleges', 'students'], 'colleges'),

  r('/api/payments', ['payments', 'enrollments', 'students'], 'payments'),
  r('/api/coupons', ['coupons', 'campaigns', 'messages', 'payments'], 'coupons'),
  r('/api/marketing/follow-ups', ['follow-ups'], 'follow-ups'),
  r('/api/expenses', ['expenses'], 'expenses'),

  r('/api/stats/marketing', ['marketing'], null),
  r('/api/campaigns', ['campaigns', 'marketing'], 'campaigns'),
  r('/api/marketing/messages', ['messages'], null),
  r('/api/marketing/announcements', ['messages'], 'messages'),
  r('/api/message-templates', ['email-templates'], 'email-templates'),
  r('/api/testimonials', 'any', 'testimonials'),
  r('/api/about-page', 'any', 'about-page'),

  r('/api/logs', ['logs'], null),
  r('/api/activity', ['activity'], null),
  // Who else is in the panel: every admin and staff member sends it (a GET, so view-only staff can too).
  r('/api/presence', 'any', null),
  // Viewers of Tickets may comment (and take back their own comments).
  r('/api/tickets/:id/comments', ['tickets'], 'tickets', true),
  r('/api/tickets', ['tickets'], 'tickets'),
  r('/api/bin', ['bin'], 'bin'),
  r('/api/uploads', null, 'any'),
];

/** The admin page an API path belongs to ('staff' for Staff & roles), for the Activity page. */
export function pageOfApi(pathname: string): AdminPageKey | 'staff' | null {
  if (/^\/api\/(admins|staff-roles)(\/|$)/.test(pathname)) return 'staff';
  const rule = RULES.find((x) => x.path.test(pathname));
  if (!rule) return null;
  if (rule.write && rule.write !== 'any') return rule.write;
  return Array.isArray(rule.read) ? rule.read[0] : null;
}

const label = (key: AdminPageKey) => ADMIN_PAGES.find((p) => p.key === key)?.label ?? key;
const hasAny = (permissions: Permissions, level: 'view' | 'manage') =>
  ADMIN_PAGES.some((p) => {
    const access = accessTo(permissions, p.key);
    return level === 'view' ? access != null : access === 'manage';
  });

/** Throws 403 when a limited admin's role doesn't cover this call. */
export function assertStaffAccess(permissions: Permissions, method: string, pathname: string) {
  const rule = RULES.find((x) => x.path.test(pathname));
  const reading = method === 'GET' || method === 'HEAD';
  if (!rule) throw new ApiError(403, 'Only full admins can do this');
  if (reading) {
    if (rule.read === 'any' ? hasAny(permissions, 'view') : rule.read?.some((key) => accessTo(permissions, key) != null)) return;
    throw new ApiError(403, rule.read && rule.read !== 'any' ? `Your role doesn't include ${label(rule.read[0])}` : 'Only full admins can see this');
  }
  if (rule.write === 'any' ? hasAny(permissions, 'manage') : rule.write && accessTo(permissions, rule.write) === 'manage') return;
  if (rule.viewersWrite && (rule.write === 'any' ? hasAny(permissions, 'view') : rule.write && accessTo(permissions, rule.write) === 'view')) return;
  if (!rule.write || rule.write === 'any') throw new ApiError(403, 'Only full admins can do this');
  throw new ApiError(403, accessTo(permissions, rule.write) === 'view' ? `Your role can only view ${label(rule.write)}` : `Your role doesn't include ${label(rule.write)}`);
}

// ---- Admin powers outside the admin routes ------------------------------------------------------

/** Pages whose staff may see test drafts and answers, and take any test or live test. */
export const TEST_PAGES: AdminPageKey[] = ['mock-tests', 'test-series', 'live-tests', 'live-series'];
/** Pages whose staff may see course drafts and watch every lesson. */
export const COURSE_PAGES: AdminPageKey[] = ['courses', 'bundles', 'library', 'files'];
/** Pages whose staff may see study material drafts and read every PDF in them without buying. */
export const MATERIAL_PAGES: AdminPageKey[] = ['study-materials', 'files'];

/**
 * Whether the caller gets an admin's extra powers for this kind of content (drafts, answers,
 * watching without buying): full admins always, staff only when their role opens one of `pages`.
 * Use this, not `role === 'admin'`, wherever admins see or do more than students.
 */
export const isContentAdmin = (caller: { role: string; permissions: Permissions | null } | null | undefined, pages: AdminPageKey[]) =>
  caller?.role === 'admin' && (caller.permissions === null || pages.some((key) => accessTo(caller.permissions, key) != null));
