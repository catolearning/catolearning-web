'use client';

import Link from 'next/link';
import { usePendingUploads } from '@/features/library/queries/library';
import styles from './PendingUploadsBanner.module.css';

/** "N uploads wait for approval", on the Video and File Library pages; nothing when none do. */
export default function PendingUploadsBanner() {
  const { data } = usePendingUploads();
  const count = (data?.videos.length ?? 0) + (data?.files.length ?? 0);
  if (!count) return null;
  return (
    <p className={styles.banner}>
      {`${count} educator upload${count === 1 ? '' : 's'} ${count === 1 ? 'waits' : 'wait'} for your approval. `}
      <Link href="/admin/library/approvals">Review them</Link>
    </p>
  );
}
