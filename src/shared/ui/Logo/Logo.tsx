import Link from 'next/link';
import cx from '@/shared/lib/cx';
import styles from './Logo.module.css';

// Brand wordmark linking home. `variant="dark"` is for dark backgrounds, `"inverse"` (white) for photos and video.
const Logo = ({ variant = 'light', className }: { variant?: 'light' | 'dark' | 'inverse'; className?: string }) => (
  <Link href="/" className={cx(styles.logo, className)}>
    <span className={cx(styles.wordmark, variant === 'dark' && styles.dark, variant === 'inverse' && styles.inverse)}>catolearning</span>
  </Link>
);

export default Logo;
