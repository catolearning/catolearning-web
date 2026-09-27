import Image from 'next/image';
import { assets } from '@/assets/assets';
import cx from '@/shared/lib/cx';
import styles from './StarRating.module.css';

// Read-only row of five star icons, filled up to floor(rating).
interface StarRatingProps {
  rating: number;
  /** xs (12px) | sm (14px) | md (16px) */
  size?: 'xs' | 'sm' | 'md';
  /** Adds a small gap between stars. */
  spaced?: boolean;
  className?: string;
}

export default function StarRating({ rating, size = 'xs', spaced = false, className }: StarRatingProps) {
  return (
    <div className={cx(styles.stars, spaced && styles.spaced, className)}>
      {[...Array(5)].map((_, i) => (
        <Image
          key={i}
          className={styles[size]}
          src={i < Math.floor(rating) ? assets.star : assets.star_blank}
          alt=""
          width={20}
          height={20}
        />
      ))}
    </div>
  );
}
