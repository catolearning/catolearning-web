import Link from 'next/link';
import { Fragment } from 'react';
import { articleBySlug } from '@/features/help/lib/articles';
import type { HelpArticle } from '@/features/help/types';
import styles from './HelpArticleBody.module.css';

/** Text with **button names** in bold; nothing else is formatted. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>
      )}
    </>
  );
}

interface HelpArticleBodyProps {
  article: HelpArticle;
  /** Only these related articles are linked (the reader's role may close others). */
  canRead: (slug: string) => boolean;
  /** Heading level of the task titles, under the article's own title. */
  level?: 2 | 3;
  /** Shown at the end, e.g. "Raise a ticket". */
  footer?: React.ReactNode;
}

// One article: what the page is for, numbered steps per task, the rules worth knowing, and related reading.
export default function HelpArticleBody({ article, canRead, level = 2, footer }: HelpArticleBodyProps) {
  const Heading = level === 2 ? 'h2' : 'h3';
  const related = (article.related ?? []).filter(canRead).flatMap((slug) => articleBySlug(slug) ?? []);
  return (
    <div className={styles.article}>
      <p className={styles.summary}>
        <Rich text={article.summary} />
      </p>
      {article.tasks.map((task) => (
        <section key={task.title} className={styles.task}>
          <Heading className={styles.heading}>{task.title}</Heading>
          <ol className={styles.steps}>
            {task.steps.map((step) => (
              <li key={step}>
                <Rich text={step} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {article.notes?.length ? (
        <section className={styles.notes}>
          <Heading className={styles.heading}>Good to know</Heading>
          <ul>
            {article.notes.map((note) => (
              <li key={note}>
                <Rich text={note} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {related.length > 0 && (
        <section className={styles.task}>
          <Heading className={styles.heading}>Related</Heading>
          <ul className={styles.related}>
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/admin/help/${r.slug}`}>{r.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {footer}
    </div>
  );
}
