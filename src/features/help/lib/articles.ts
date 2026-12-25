import { CONTENT_ARTICLES } from '@/features/help/articles/content';
import { PEOPLE_ARTICLES } from '@/features/help/articles/people';
import { SALES_ARTICLES } from '@/features/help/articles/sales';
import { SYSTEM_ARTICLES } from '@/features/help/articles/system';
import { TEST_ARTICLES } from '@/features/help/articles/tests';
import type { HelpArticle } from '@/features/help/types';
import { accessTo, pageForPath, type Permissions } from '@/shared/permissions';

export const HELP_ARTICLES: HelpArticle[] = [...CONTENT_ARTICLES, ...TEST_ARTICLES, ...PEOPLE_ARTICLES, ...SALES_ARTICLES, ...SYSTEM_ARTICLES];

/** The order groups are listed in: the sidebar's, with guides first. */
export const HELP_GROUPS = ['Guides', 'Overview', 'Content', 'Mock tests', 'People', 'Sales', 'Marketing', 'System'];

export const articleBySlug = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);

/**
 * The articles someone may read: full admins all; staff those for pages their role opens, and guides
 * that cover at least one of those pages. Staff & roles is full admins' only.
 */
export function visibleArticles(permissions: Permissions | null) {
  const opens = (a: HelpArticle) => (a.slug === 'staff-roles' ? permissions === null : !a.page || accessTo(permissions, a.page) != null);
  const pages = HELP_ARTICLES.filter((a) => a.page && opens(a));
  return HELP_ARTICLES.filter((a) => a.everyone || (a.page || a.slug === 'staff-roles' ? opens(a) : (a.related ?? []).some((slug) => pages.some((p) => p.slug === slug))));
}

/** The article a panel page's "?" opens: one written for that path, else its page's main one. */
export function articleForPath(pathname: string, articles: HelpArticle[]) {
  let best: { article: HelpArticle; length: number } | null = null;
  for (const article of articles) {
    for (const path of article.paths ?? []) {
      const match = pathname === path || pathname.startsWith(`${path}/`);
      if (match && (!best || path.length > best.length)) best = { article, length: path.length };
    }
  }
  if (best) return best.article;
  const page = pageForPath(pathname);
  return articles.find((a) => a.page && a.page === page) ?? null;
}

/** Everything an article says, for search. */
export const articleText = (a: HelpArticle) =>
  [a.title, a.group, a.summary, ...a.tasks.flatMap((t) => [t.title, ...t.steps]), ...(a.notes ?? [])].join(' ').replace(/\*\*/g, '');

/** Articles holding every typed word, title matches first. */
export function searchArticles(articles: HelpArticle[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return articles;
  const hits = articles.filter((a) => {
    const text = articleText(a).toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const inTitle = (a: HelpArticle) => words.every((w) => a.title.toLowerCase().includes(w));
  return hits.sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)));
}
