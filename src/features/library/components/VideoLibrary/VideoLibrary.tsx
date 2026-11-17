'use client';

import { usePathname } from 'next/navigation';
import { useLibraries, useVideos } from '@/features/library/queries/library';
import { BUNNY_LIBRARY_ID, BUNNY_LIBRARY_NAME } from '@/features/library/lib/bunny';
import QueryState from '@/shared/ui/QueryState';
import LibraryCard from '../LibraryCard';
import styles from './VideoLibrary.module.css';
import PendingUploadsBanner from '@/features/library/components/PendingUploadsBanner';

// Video Library page (/admin/library), laid out like Bunny Stream: the
// library comes first, and opening it lists its collections
// (LibraryCollections), each holding videos. The app uses the one Bunny
// library from the env, shared by all admins.
export default function VideoLibrary() {
  const librariesQuery = useLibraries();
  const videosQuery = useVideos();
  const pathname = usePathname();

  return (
    <section className={styles.section}>
      <PendingUploadsBanner />
      <div>
        <h2 className={styles.title}>Libraries</h2>
        <p className={styles.intro}>Your Bunny Stream video library. Open it to see its collections and upload videos.</p>
      </div>

      <QueryState queries={[librariesQuery, videosQuery]}>
        {(collections, videos) => {
          // Videos in collection order, so the cover shows the first collection's first video.
          const videoById = new Map(videos.map((v) => [v._id, v]));
          const ordered = collections.flatMap((c) => c.videoIds.flatMap((id) => videoById.get(id) ?? []));
          const count = collections.length;
          return (
            <div className={styles.grid}>
              <LibraryCard
                name={BUNNY_LIBRARY_NAME}
                videos={ordered}
                href={`${pathname}/${BUNNY_LIBRARY_ID}`}
                badge={`${count} collection${count === 1 ? '' : 's'} · ${ordered.length} video${ordered.length === 1 ? '' : 's'}`}
              />
            </div>
          );
        }}
      </QueryState>
    </section>
  );
}
