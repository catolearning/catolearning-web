import Link from 'next/link';
import { formatDuration } from '@/shared/lib/format';
import { IconTrash } from '@/shared/ui/icons';
import type { Video } from '@/features/library/types';
import LibraryCover from '../LibraryCover';
import styles from './LibraryCard.module.css';

const minutesOf = (video: Video) => Math.round((video.durationSeconds || 0) / 60);

// One tile in the Video Library: the Bunny library itself, or one of its
// collections. Stacked "playlist" cover with a count badge, name, total
// runtime and (for collections) a delete action.
interface LibraryCardProps {
  name: string;
  /** Its videos, in order. */
  videos: Video[];
  href: string;
  /** Badge text; defaults to the video count. */
  badge?: string;
  /** e.g. "Made by Arjun" for a collection an educator created. */
  byline?: string;
  onDelete?: () => void;
}

export default function LibraryCard({ name, videos, href, badge, byline, onDelete }: LibraryCardProps) {
  const totalMinutes = videos.reduce((sum, v) => sum + minutesOf(v), 0);

  return (
    <div>
      <Link href={href} className={styles.link}>
        <LibraryCover firstVideo={videos[0]} shadeClassName={styles.shade}>
          <div className={styles.count}>{badge ?? `${videos.length} video${videos.length === 1 ? '' : 's'}`}</div>
        </LibraryCover>
        <p className={styles.name}>{name}</p>
        <p className={styles.duration}>{formatDuration(totalMinutes)}</p>
        {byline && <p className={styles.duration}>{byline}</p>}
      </Link>
      {onDelete && (
        <button type="button" onClick={onDelete} className={styles.delete}>
          <IconTrash className={styles.trash} /> Delete
        </button>
      )}
    </div>
  );
}
