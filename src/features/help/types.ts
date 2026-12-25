import type { AdminPageKey } from '@/shared/permissions';

/**
 * One Help article. Text may mark a button or field name as **bold**; nothing else is formatted.
 * Keep every article true to the screens: when a page changes, change its article in the same commit.
 */
export interface HelpArticle {
  /** Its address: /admin/help/<slug>. */
  slug: string;
  title: string;
  /** Where it's listed: the sidebar's groups, or "Guides" for ones that span pages. */
  group: string;
  /** The admin page it explains: its "?" opens this, and staff see it only if their role opens that page. */
  page?: AdminPageKey;
  /** Panel paths (and everything under them) whose "?" opens this rather than the page's main article. */
  paths?: string[];
  /** Shown to everyone in the panel: a page every role opens, so it has no `page` key. */
  everyone?: boolean;
  /** What the page is for, in a line or two. */
  summary: string;
  tasks: { title: string; steps: string[] }[];
  /** The rules that surprise people. */
  notes?: string[];
  /** Slugs of articles worth reading next. */
  related?: string[];
}
