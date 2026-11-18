'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/features/auth';
import HelpArticleBody from '@/features/help/components/HelpArticleBody';
import HelpFooter from '@/features/help/components/HelpFooter';
import { articleForPath, visibleArticles } from '@/features/help/lib/articles';
import Drawer, { DrawerBody, DrawerHeader, DrawerTitle } from '@/shared/ui/Drawer';
import styles from './HelpButton.module.css';

// "?" in the admin top bar: this page's Help article in a drawer, so it can be read beside the work.
// Pages without an article open the Help index.
export default function HelpButton() {
  const pathname = usePathname();
  const { permissions } = useAuth();
  const [open, setOpen] = useState(false);
  const articles = visibleArticles(permissions);
  const readable = new Set(articles.map((a) => a.slug));
  const article = pathname.startsWith('/admin/help') ? null : articleForPath(pathname, articles);

  if (!article) {
    return (
      <Link href="/admin/help" className={styles.button} aria-label="Help" title="Help">
        ?
      </Link>
    );
  }
  return (
    <>
      <button type="button" className={styles.button} onClick={() => setOpen(true)} aria-label={`Help: ${article.title}`} title={`Help: ${article.title}`}>
        ?
      </button>
      {open && (
        <Drawer size="lg" onClose={() => setOpen(false)} closeOnEscape>
          <DrawerHeader onClose={() => setOpen(false)}>
            <DrawerTitle>{article.title}</DrawerTitle>
            <Link href="/admin/help" className={styles.all} onClick={() => setOpen(false)}>
              All help articles
            </Link>
          </DrawerHeader>
          <DrawerBody>
            <HelpArticleBody article={article} canRead={(slug) => readable.has(slug)} level={3} footer={<HelpFooter />} />
          </DrawerBody>
        </Drawer>
      )}
    </>
  );
}
