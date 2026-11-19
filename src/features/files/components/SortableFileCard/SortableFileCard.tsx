'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { IconGrip, IconSettings, IconTrash } from '@/shared/ui/icons';
import type { LibraryFile } from '@/features/files/types';
import FileThumbnail from '../FileThumbnail';
import styles from './SortableFileCard.module.css';

// SortableVideoCard for PDFs: the page thumbnail with its position and size
// in the corners (click it to manage), the title below, wrapped rather than
// truncated, and how many study materials use it. Drag the grip to reorder.
interface SortableFileCardProps {
  file: LibraryFile;
  /** Position within the whole collection (not just the filtered view). */
  index: number;
  onManage: () => void;
  onDelete: () => void;
}

export default function SortableFileCard({ file, index, onManage, onDelete }: SortableFileCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: file._id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  return (
    <div ref={setNodeRef} style={style} className={styles.card}>
      <FileThumbnail as="button" type="button" sizeBytes={file.sizeBytes} position={index + 1} onClick={onManage} aria-label={`Manage ${file.title}`} className={styles.thumb}>
        <div className={styles.hover}>
          <IconSettings className={styles.play} />
        </div>
      </FileThumbnail>
      <p className={styles.name}>{file.title}</p>
      {/* An educator's upload: nobody can use it in a study material until it's approved. */}
      {file.approval !== 'approved' && <p className={styles.approval}>{file.approval === 'pending' ? 'Waiting for approval' : 'Rejected'}</p>}
      <p className={styles.size}>{file.usedIn ? `In ${file.usedIn} study material${file.usedIn === 1 ? '' : 's'}` : 'Not in a study material yet'}</p>
      <div className={styles.actions}>
        <button type="button" {...attributes} {...listeners} className={styles.grip} aria-label="Drag to reorder">
          <IconGrip className={styles.icon} />
        </button>
        <div className={styles.buttons}>
          <button type="button" onClick={onManage} className={styles.manage} aria-label="Manage file">
            <IconSettings className={styles.icon} />
          </button>
          <button type="button" onClick={onDelete} className={styles.delete} aria-label="Delete file">
            <IconTrash className={styles.icon} />
          </button>
        </div>
      </div>
    </div>
  );
}
