import Link from 'next/link';
import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import styles from './EmptyState.module.css';

type Action = { label: string; href: string } | { label: string; onClick: () => void };

interface EmptyStateProps {
  /** A short heading ("No courses yet"). With it, or an action, the state is a dashed panel. */
  title?: string;
  /** What to do about it: a link or a button. */
  action?: Action;
  className?: string;
  /** The explanation; on its own, a muted one-line message. */
  children?: ReactNode;
}

// "Nothing here": a muted line for small spots ("No results"), or, given a title or an action,
// a panel that says what's missing and what to do next. Use it rather than a local `.empty`.
export default function EmptyState({ title, action, className, children }: EmptyStateProps) {
  if (!title && !action) return <p className={cx(styles.line, className)}>{children}</p>;
  return (
    <div className={cx(styles.panel, className)}>
      {title && <p className={styles.title}>{title}</p>}
      {children && <p className={styles.text}>{children}</p>}
      {action &&
        ('href' in action ? (
          <Link href={action.href} className={styles.action}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={styles.action}>
            {action.label}
          </button>
        ))}
    </div>
  );
}
