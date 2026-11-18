'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/features/auth';
import { Rich } from '@/features/help/components/HelpArticleBody';
import { HELP_GROUPS, searchArticles, visibleArticles } from '@/features/help/lib/articles';
import SearchInput from '@/shared/ui/SearchInput';
import styles from './HelpView.module.css';

// The Help index (/admin/help): every article the reader's role opens, grouped like the sidebar,
// with a search across their whole text. Each page's "?" in the top bar opens its own article.
export default function HelpView() {
  const { permissions } = useAuth();
  const [query, setQuery] = useState('');
  const articles = searchArticles(visibleArticles(permissions), query);
  const searching = query.trim().length > 0;

  return (
    <div className={styles.page}>
      <p className={styles.lead}>
        How to use each page of this panel. On any page, the <strong>?</strong> in the top bar opens its article beside your work, and Ctrl/⌘+K finds
        articles too.
      </p>
      <SearchInput value={query} onChange={setQuery} placeholder="Search help, e.g. refund, coupon, live test…" aria-label="Search help" />
      {searching ? (
        articles.length ? (
          <ul className={styles.list}>
            {articles.map((a) => (
              <Item key={a.slug} slug={a.slug} title={a.title} summary={a.summary} group={a.group} />
            ))}
          </ul>
        ) : (
          <p className={styles.lead}>Nothing matches. Try another word, like the page’s name or the button you’re looking for.</p>
        )
      ) : (
        HELP_GROUPS.map((group) => {
          const inGroup = articles.filter((a) => a.group === group);
          if (!inGroup.length) return null;
          return (
            <section key={group} className={styles.group} aria-labelledby={`help-${group}`}>
              <h2 id={`help-${group}`} className={styles.groupTitle}>
                {group}
              </h2>
              <ul className={styles.list}>
                {inGroup.map((a) => (
                  <Item key={a.slug} slug={a.slug} title={a.title} summary={a.summary} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

function Item({ slug, title, summary, group }: { slug: string; title: string; summary: string; group?: string }) {
  return (
    <li>
      <Link href={`/admin/help/${slug}`} className={styles.item}>
        <span className={styles.title}>
          {title}
          {group && <span className={styles.groupTag}>{group}</span>}
        </span>
        <span className={styles.summary}>
          <Rich text={summary} />
        </span>
      </Link>
    </li>
  );
}
