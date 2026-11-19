'use client';

import { useFileCollections, useFileLibrary } from '@/features/files/queries/files';
import { fileCollectionsPath } from '@/features/files/lib/library';
import QueryState from '@/shared/ui/QueryState';
import FileLibraryCard from '../FileLibraryCard';
import styles from './FileLibrary.module.css';
import { PendingUploadsBanner } from '@/features/library';

// File Library page (/admin/files), laid out like the Video Library: the
// Bunny Storage zone comes first, and opening it lists its collections
// (FileCollections), each holding PDFs. The app uses the one zone from the
// env, shared by all admins.
export default function FileLibrary() {
  const libraryQuery = useFileLibrary();
  const collectionsQuery = useFileCollections();

  return (
    <section className={styles.section}>
      <PendingUploadsBanner />
      <div>
        <h2 className={styles.title}>Libraries</h2>
        <p className={styles.intro}>
          Your Bunny Storage zone for the PDFs (notes and slides) that make up study materials. Open it to see its collections and upload PDFs.
          Students can only read them in the protected reader, never download them.
        </p>
      </div>

      <QueryState queries={[libraryQuery, collectionsQuery]}>
        {(library, collections) => {
          const files = collections.reduce((n, c) => n + c.fileCount, 0);
          const bytes = collections.reduce((n, c) => n + c.totalBytes, 0);
          const count = collections.length;
          return (
            <div className={styles.grid}>
              <FileLibraryCard
                name={library.name}
                fileCount={files}
                totalBytes={bytes}
                href={fileCollectionsPath}
                badge={`${count} collection${count === 1 ? '' : 's'} · ${files} PDF${files === 1 ? '' : 's'}`}
              />
            </div>
          );
        }}
      </QueryState>
    </section>
  );
}
