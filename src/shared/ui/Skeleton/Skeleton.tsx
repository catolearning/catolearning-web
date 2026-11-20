import type { CSSProperties } from 'react';
import cx from '@/shared/lib/cx';
import styles from './Skeleton.module.css';

interface SkeletonProps {
  /** CSS width; defaults to the full line. */
  width?: CSSProperties['width'];
  /** CSS height; defaults to one line of small text. */
  height?: CSSProperties['height'];
  /** A 16:9 block, like a course thumbnail. */
  thumb?: boolean;
  /** A circle (avatars). */
  round?: boolean;
  className?: string;
}

// A grey placeholder shaped like the content on its way, so the page doesn't jump when it arrives.
// Hidden from screen readers: the view around it says it's loading.
export default function Skeleton({ width, height, thumb, round, className }: SkeletonProps) {
  return <span aria-hidden="true" className={cx(styles.block, thumb && styles.thumb, round && styles.round, className)} style={{ width, height }} />;
}
