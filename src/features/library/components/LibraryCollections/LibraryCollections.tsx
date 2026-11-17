'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCreateLibrary, useDeleteLibrary, useLibraries, useVideos } from '@/features/library/queries/library';
import { useToast } from '@/shared/ui/Toast';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import { IconPlus } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { FilteredList } from '@/shared/data-table/FilterBar';
import EmptyState from '@/shared/ui/EmptyState';
import { BUNNY_LIBRARY_ID, BUNNY_LIBRARY_NAME } from '@/features/library/lib/bunny';
import type { Library } from '@/features/library/types';
import LibraryCard from '../LibraryCard';
import styles from './LibraryCollections.module.css';
import { useUndoDelete } from '@/features/bin';
import { useEducators } from '@/features/people';

// The Bunny library's collections (/admin/library/[libraryId]), like a
// library's Collections tab on bunny.net. Collections are stored as Library
// rows (one per Bunny collection, plus "Uncategorized" for videos in none).
// Create a collection here, then land on its own page (LibraryDetail) to
// upload videos into it. A video belongs to one collection, so deleting a
// collection takes its videos with it.
export default function LibraryCollections({ libraryId }: { libraryId: string }) {
  const librariesQuery = useLibraries();
  const videosQuery = useVideos();
  const createLibrary = useCreateLibrary();
  const deleteLibrary = useDeleteLibrary();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const pathname = usePathname();
  // Names collections an educator made (staff without the Educators page just don't see them).
  const educatorName = new Map((useEducators().data ?? []).map((e) => [e._id, e.name]));
  const router = useRouter();

  const [pendingDeleteLibrary, setPendingDeleteLibrary] = useState<Library | null>(null);
  const [newLibraryName, setNewLibraryName] = useState('');

  // Only the Bunny library from the env exists.
  if (libraryId !== BUNNY_LIBRARY_ID) {
    return (
      <div className={styles.notFound}>
        <EmptyState>Library not found.</EmptyState>
        <Link href="/admin/library" className={styles.back}>
          Back to Video Library
        </Link>
      </div>
    );
  }

  const handleCreate = () => {
    const name = newLibraryName.trim();
    if (!name) return;
    createLibrary.mutate(
      { name },
      {
        // Straight into the new collection's own page — "create, then upload
        // into it" is one continuous flow instead of create-then-hunt-for-it.
        onSuccess: (library) => {
          setNewLibraryName('');
          router.push(`${pathname}/${library._id}`);
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  const handleDelete = (library: Library) => {
    setPendingDeleteLibrary(null);
    deleteLibrary.mutate(library._id, {
      onSuccess: (result) => undoDelete(result, 'Collection deleted'),
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <div className={styles.page}>
      <Link href="/admin/library" className={styles.back}>
        ← Back to Video Library
      </Link>
      <section className={styles.section}>
        <div>
          <h2 className={styles.title}>{BUNNY_LIBRARY_NAME}</h2>
          <p className={styles.intro}>
            Collections in this Bunny Stream library. Create one here (it&rsquo;s created on Bunny too), then upload videos into it on its
            own page. Collections and videos added on the bunny.net dashboard show up here as well.
          </p>
        </div>

        <div className={styles.create}>
          <Input
            value={newLibraryName}
            onChange={(e) => setNewLibraryName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="New collection name"
            className={styles.createInput}
          />
          <Button onClick={handleCreate} disabled={createLibrary.isPending} className={styles.createButton}>
            <IconPlus className={styles.plus} /> Create
          </Button>
        </div>

        <QueryState queries={[librariesQuery, videosQuery]}>
          {(libraries, videos) => {
            const videoById = new Map(videos.map((v) => [v._id, v]));
            return libraries.length === 0 ? (
              <p className={styles.empty}>No collections yet.</p>
            ) : (
              // A video's name finds the collection it's in.
              <FilteredList
                rows={libraries}
                searchKeys={['name']}
                searchText={(library) => library.videoIds.map((id) => videoById.get(id)?.fileName ?? '').join(' ')}
                filters={[
                  {
                    id: 'empty',
                    label: 'All collections',
                    options: [
                      { value: 'yes', label: 'With videos' },
                      { value: 'no', label: 'Empty' },
                    ],
                    test: (library, v) => library.videoIds.length > 0 === (v === 'yes'),
                  },
                ]}
                placeholder="Search collections or video names…"
              >
                {(shown) => (
                  <div className={styles.grid}>
                    {shown.map((library) => (
                      <LibraryCard
                        key={library._id}
                        name={library.name}
                        videos={library.videoIds.flatMap((id) => videoById.get(id) ?? [])}
                        href={`${pathname}/${library._id}`}
                        byline={library.createdByEducatorId ? `Made by ${educatorName.get(library.createdByEducatorId) ?? 'an educator'}` : undefined}
                        onDelete={() => setPendingDeleteLibrary(library)}
                      />
                    ))}
                  </div>
                )}
              </FilteredList>
            );
          }}
        </QueryState>
      </section>

      {pendingDeleteLibrary && (
        <ConfirmDialog
          title="Delete this collection?"
          message={`Its ${pendingDeleteLibrary.videoIds.length} video${pendingDeleteLibrary.videoIds.length === 1 ? '' : 's'} go with it, and you can restore it all from the Bin for 7 days. It's refused while a course lesson still uses one of them.`}
          onCancel={() => setPendingDeleteLibrary(null)}
          onConfirm={() => handleDelete(pendingDeleteLibrary)}
        />
      )}
    </div>
  );
}
