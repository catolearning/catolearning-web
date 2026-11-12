import Link from 'next/link';
import cx from '@/shared/lib/cx';
import styles from './Logo.module.css';

// Brand wordmark linking home. `variant="dark"` is for dark backgrounds.
const Logo = ({ variant = 'light', className }: { variant?: 'light' | 'dark'; className?: string }) => (
  <Link href="/" className={cx(styles.logo, className)}>
    <span className={cx(styles.wordmark, variant === 'dark' && styles.dark)}>CatoLearning</span>
  </Link>
);

export default Logo;
