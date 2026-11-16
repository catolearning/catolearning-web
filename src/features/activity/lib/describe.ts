import type { ActivityEntry, ActivityValue } from '@/features/activity/types';
import { ADMIN_PAGES } from '@/shared/permissions';

// Plain words for the Activity page: field names as admins know them, values as they'd read them.

const FIELD_NAMES: Record<string, string> = {
  courseTitle: 'Title',
  courseDescription: 'Description',
  courseThumbnail: 'Thumbnail',
  coursePrice: 'Price',
  courseContent: 'Lessons',
  educatorId: 'Educator',
  isPublished: 'Published',
  isComingSoon: 'Coming soon',
  isActive: 'Active',
  isFree: 'Free',
  isPreviewFree: 'Free preview',
  durationMinutes: 'Duration (minutes)',
  correctIndex: 'Correct answer',
  courseIds: 'Courses',
  testIds: 'Tests',
  content: 'Tests in it',
  sections: 'Sections',
  options: 'Options',
  startsAt: 'Starts',
  expiresAt: 'Expires',
  entryMinutes: 'Entry window (minutes)',
  maxUses: 'Most uses',
  perUserOnce: 'Once per student',
  staffRoleId: 'Staff role',
  permissions: 'Page access',
  href: 'Link',
  imageUrl: 'Image',
  imagePosition: 'Image position',
  liveSeriesId: 'Live series',
  testId: 'Test',
};

export function fieldLabel(field: string) {
  if (FIELD_NAMES[field]) return FIELD_NAMES[field];
  const words = field.replace(/Id$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
}

export function describeValue(value: ActivityValue | undefined) {
  if (value === undefined) return 'changed';
  if (value === null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value === '') return '(empty)';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  return String(value);
}

export const pageLabel = (key: string) => (key === 'staff' ? 'Staff & roles' : (ADMIN_PAGES.find((p) => p.key === key)?.label ?? key));

const ARTICLE = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/** "updated" + "the course", or "created" + "a coupon". */
export function sentence(entry: ActivityEntry) {
  const thing = entry.label ? `the ${entry.target}` : `${ARTICLE(entry.target)} ${entry.target}`;
  return { verb: entry.action, thing };
}

// Things with an editor of their own open there; the rest open their page's list.
const EDITORS: Record<string, string> = { course: '/admin/courses', 'mock test': '/admin/mock-tests', 'test series': '/admin/test-series' };

export function linkFor(entry: ActivityEntry) {
  if (entry.action === 'deleted') return '/admin/bin';
  if (entry.targetId && EDITORS[entry.target]) return `${EDITORS[entry.target]}/${entry.targetId}`;
  if (entry.page === 'staff') return '/admin/admins';
  return ADMIN_PAGES.find((p) => p.key === entry.page)?.path ?? null;
}
