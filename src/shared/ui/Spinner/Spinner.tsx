import cx from '@/shared/lib/cx';
import styles from './Spinner.module.css';

interface SpinnerProps {
  /** sm for inline/section loading, lg for a whole page. */
  size?: 'sm' | 'lg';
  className?: string;
}

// Centered loading indicator that fills the space it's given.
export default function Spinner({ size = 'sm', className }: SpinnerProps) {
  return (
    <div className={cx(styles.wrap, className)} role="status" aria-label="Loading">
      <div className={cx(styles.spinner, styles[size])} />
    </div>
  );
}
