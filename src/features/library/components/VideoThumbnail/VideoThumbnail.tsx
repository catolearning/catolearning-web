import type { ComponentPropsWithoutRef, ElementType } from 'react';
import { thumbnailFor } from '@/features/library/lib/bunny';
import { formatClock } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import type { VideoMeta } from '@/features/library/types';
import styles from './VideoThumbnail.module.css';

// 16:9 video frame with a m:ss duration badge (bottom-right) and, when
// `position` is given, a numbered badge (top-left). Render as any element
// via `as` (e.g. a <button> when the thumbnail is clickable); extra
// overlays go in `children`.
type VideoThumbnailProps = ComponentPropsWithoutRef<'button'> & {
  as?: ElementType;
  video: Pick<VideoMeta, 'thumbnailFrame' | 'durationSeconds'>;
  position?: number;
};

export default function VideoThumbnail({ as: Tag = 'div', video, position, className, children, ...rest }: VideoThumbnailProps) {
  return (
    <Tag className={cx(styles.thumb, className)} style={{ backgroundImage: thumbnailFor(video) }} {...rest}>
      {children}
      {position != null && <span className={styles.position}>{position}</span>}
      <span className={styles.duration}>{formatClock(video.durationSeconds)}</span>
    </Tag>
  );
}
