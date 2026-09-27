import cx from '@/shared/lib/cx';
import styles from './ProgressBar.module.css';

// Stand-in for the `rc-progress` package's <Line> component — a plain div
// gives the same visual with none of the SVG machinery. Style the track
// (e.g. its background) via `className`.
export default function ProgressBar({ percent = 0, className }: { percent?: number; className?: string }) {
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <div className={cx(styles.track, className)}>
      <div className={styles.fill} style={{ width: `${clamped}%` }} />
    </div>
  );
}
