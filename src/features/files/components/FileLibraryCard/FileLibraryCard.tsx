import Link from 'next/link';
import { formatFileSize } from '@/shared/lib/format';
import { IconTrash } from '@/shared/ui/icons';
import FileCover from '../FileCover';
import styles from './FileLibraryCard.module.css';

// One tile in the File Library, like LibraryCard in the Video Library: the
// storage zone itself, or one of its collections. Stacked cover with a count
// badge, name, total size and (for collections) a delete action.
interface FileLibraryCardProps {
  name: string;
  fileCount: number;
  totalBytes: number;
  href: string;
  /** Badge text; defaults to the PDF count. */
  badge?: string;
  /** e.g. "Made by Arjun" for a collection an educator created. */
  byline?: string;
  onDelete?: () => void;
}

export default function FileLibraryCard({ name, fileCount, totalBytes, href, badge, byline, onDelete }: FileLibraryCardProps) {
  return (
    <div>
      <Link href={href} className={styles.link}>
        <FileCover hasFiles={fileCount > 0} shadeClassName={styles.shade}>
          <div className={styles.count}>{badge ?? `${fileCount} PDF${fileCount === 1 ? '' : 's'}`}</div>
        </FileCover>
        <p className={styles.name}>{name}</p>
        <p className={styles.meta}>{formatFileSize(totalBytes) || 'Empty'}</p>
        {byline && <p className={styles.meta}>{byline}</p>}
      </Link>
      {onDelete && (
        <button type="button" onClick={onDelete} className={styles.delete}>
          <IconTrash className={styles.trash} /> Delete
        </button>
      )}
    </div>
  );
}
