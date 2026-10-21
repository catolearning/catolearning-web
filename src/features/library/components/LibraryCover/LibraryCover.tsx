import type { ReactNode } from 'react';
import { IconPlay } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import { thumbnailStyle } from '@/features/library/lib/bunny';
import type { VideoMeta } from '@/features/library/types';
import styles from './LibraryCover.module.css';

const EMPTY_COVER = 'linear-gradient(135deg,#9ca3af,#6b7280)';

// Stacked-thumbnail "playlist cover", YouTube-style: two offset layers
// peeking out behind the top thumbnail imply a stack of videos. Uses the
// first video's frame, or a neutral gradient for an empty library.
interface LibraryCoverProps {
  firstVideo?: VideoMeta;
  /** sm (grid tiles) | lg (library page header) */
  size?: 'sm' | 'lg';
  className?: string;
  /** Lets a parent restyle the dark overlay (e.g. on hover). */
  shadeClassName?: string;
  children?: ReactNode;
}

export default function LibraryCover({ firstVideo, size = 'sm', className, shadeClassName, children }: LibraryCoverProps) {
  return (
    <div className={cx(styles.stack, styles[size], className)}>
      <div className={styles.layerBack} />
      <div className={styles.layerMid} />
      <div className={styles.cover} style={firstVideo ? thumbnailStyle(firstVideo) : { backgroundImage: EMPTY_COVER }}>
        <div className={cx(styles.shade, shadeClassName)}>
          <IconPlay className={styles.play} />
        </div>
        {children}
      </div>
    </div>
  );
}
