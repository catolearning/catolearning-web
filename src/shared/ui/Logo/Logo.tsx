import Image from 'next/image';
import Link from 'next/link';
import cx from '@/shared/lib/cx';
import styles from './Logo.module.css';

// Brand wordmark linking home. `variant="dark"` is for dark backgrounds, `"inverse"` (white) for photos and video.
// `mark` puts the logo tile (white C on blue) before it, and the wordmark takes the tile's blue; the link's name stays the wordmark.
const Logo = ({ variant = 'light', mark = false, className }: { variant?: 'light' | 'dark' | 'inverse'; mark?: boolean; className?: string }) => (
  <Link href="/" className={cx(styles.logo, className)}>
    {mark && <Image src="/assets/brand/logo-email.png" alt="" width={32} height={32} className={styles.mark} unoptimized />}
    <span className={cx(styles.wordmark, mark && styles.brand, variant === 'dark' && styles.dark, variant === 'inverse' && styles.inverse)}>catolearning</span>
  </Link>
);

export default Logo;
