import Link from 'next/link';
import { formatDuration } from '@/shared/lib/format';
import { IconTrash } from '@/shared/ui/icons';
import type { Library, Video } from '@/features/library/types';
import LibraryCover from '../LibraryCover';
import styles from './LibraryCard.module.css';

const minutesOf = (video: Video) => Math.round((video.durationSeconds || 0) / 60);

// One library tile in the Video Library grid: stacked "playlist" cover with
// a video-count badge, name, total runtime and a delete action.
interface LibraryCardProps {
  library: Library;
  /** The library's videos, in order. */
  videos: Video[];
  href: string;
  onDelete: () => void;
}

export default function LibraryCard({ library, videos, href, onDelete }: LibraryCardProps) {
  const totalMinutes = videos.reduce((sum, v) => sum + minutesOf(v), 0);

  return (
    <div>
      <Link href={href} className={styles.link}>
        <LibraryCover firstVideo={videos[0]} shadeClassName={styles.shade}>
          <div className={styles.count}>
            {videos.length} video{videos.length === 1 ? '' : 's'}
          </div>
        </LibraryCover>
        <p className={styles.name}>{library.name}</p>
        <p className={styles.duration}>{formatDuration(totalMinutes)}</p>
      </Link>
      <button type="button" onClick={onDelete} className={styles.delete}>
        <IconTrash className={styles.trash} /> Delete
      </button>
    </div>
  );
}
