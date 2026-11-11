import type { ComponentPropsWithoutRef, ElementType } from 'react';
import { formatFileSize } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import styles from './FileThumbnail.module.css';

// The PDF counterpart of VideoThumbnail: the same 16:9 frame and corner
// badges (position top-left, size bottom-right where the video shows its
// duration), with a drawn page instead of a video frame. Render as any
// element via `as`; extra overlays go in `children`.
type FileThumbnailProps = ComponentPropsWithoutRef<'button'> & {
  as?: ElementType;
  /** Leave out to hide the size badge (e.g. a collection cover). */
  sizeBytes?: number;
  position?: number;
};

export function PageArt() {
  return (
    <span className={styles.page} aria-hidden>
      <span className={styles.label}>PDF</span>
      <span className={styles.line} />
      <span className={styles.line} />
      <span className={styles.line} />
      <span className={styles.line} />
    </span>
  );
}

export default function FileThumbnail({ as: Tag = 'div', sizeBytes, position, className, children, ...rest }: FileThumbnailProps) {
  return (
    <Tag className={cx(styles.thumb, className)} {...rest}>
      <PageArt />
      {children}
      {position != null && <span className={styles.position}>{position}</span>}
      {sizeBytes != null && <span className={styles.size}>{formatFileSize(sizeBytes)}</span>}
    </Tag>
  );
}
