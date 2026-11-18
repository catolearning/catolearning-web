'use client';

import Link from 'next/link';
import { useAuth } from '@/features/auth';
import HelpArticleBody from '@/features/help/components/HelpArticleBody';
import HelpFooter from '@/features/help/components/HelpFooter';
import { visibleArticles } from '@/features/help/lib/articles';
import EmptyState from '@/shared/ui/EmptyState';
import styles from './HelpArticleView.module.css';

// One Help article on its own page (/admin/help/<slug>), for links and the page jumper.
export default function HelpArticleView({ slug }: { slug: string }) {
  const { permissions } = useAuth();
  const articles = visibleArticles(permissions);
  const article = articles.find((a) => a.slug === slug);
  const readable = new Set(articles.map((a) => a.slug));
  return (
    <div className={styles.page}>
      <Link href="/admin/help" className={styles.back}>
        ← All help articles
      </Link>
      {article ? (
        <>
          <h2 className={styles.title}>{article.title}</h2>
          <HelpArticleBody article={article} canRead={(s) => readable.has(s)} level={3} footer={<HelpFooter />} />
        </>
      ) : (
        <EmptyState>This article isn’t here, or your role doesn’t include its page.</EmptyState>
      )}
    </div>
  );
}
