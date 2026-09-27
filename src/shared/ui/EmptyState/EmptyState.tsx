import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import styles from './EmptyState.module.css';

// Muted one-line message for "not found" / "nothing here" states.
export default function EmptyState({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cx(styles.empty, className)}>{children}</p>;
}
