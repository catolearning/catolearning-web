'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { formatFileSize } from '@/shared/lib/format';
import { IconTrash, IconSettings, IconGrip, IconPlay } from '@/shared/ui/icons';
import type { Video } from '@/features/library/types';
import VideoThumbnail from '../VideoThumbnail';
import styles from './SortableVideoCard.module.css';

// A YouTube-grid-style video card: full-width thumbnail on top with the
// duration badge and its position number in the corners, a hover play icon
// that doubles as a shortcut into the manage panel, and the title below —
// wrapped rather than truncated, same as the video pool's cards. Drag the
// grip handle to reorder (how YouTube itself reorders a playlist).
interface SortableVideoCardProps {
  video: Video;
  /** Position within the whole library (not just the filtered view). */
  index: number;
  onManage: () => void;
  onDelete: () => void;
}

export default function SortableVideoCard({ video, index, onManage, onDelete }: SortableVideoCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: video._id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  return (
    <div ref={setNodeRef} style={style} className={styles.card}>
      <VideoThumbnail as="button" type="button" video={video} position={index + 1} onClick={onManage} aria-label="Manage video" className={styles.thumb}>
        <div className={styles.hover}>
          <IconPlay className={styles.play} />
        </div>
      </VideoThumbnail>
      <p className={styles.name}>{video.fileName}</p>
      {/* An educator's upload: nobody can use it in a lesson until it's approved (Video Library → Approvals). */}
      {video.approval !== 'approved' && <p className={styles.approval}>{video.approval === 'pending' ? 'Waiting for approval' : 'Rejected'}</p>}
      {video.fileSizeBytes ? <p className={styles.size}>{formatFileSize(video.fileSizeBytes)}</p> : null}
      <div className={styles.actions}>
        <button type="button" {...attributes} {...listeners} className={styles.grip} aria-label="Drag to reorder">
          <IconGrip className={styles.icon} />
        </button>
        <div className={styles.buttons}>
          <button type="button" onClick={onManage} className={styles.manage} aria-label="Manage video">
            <IconSettings className={styles.icon} />
          </button>
          <button type="button" onClick={onDelete} className={styles.delete} aria-label="Delete video">
            <IconTrash className={styles.icon} />
          </button>
        </div>
      </div>
    </div>
  );
}
