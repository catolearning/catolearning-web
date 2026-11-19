'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUndoDelete } from '@/features/bin';
import { useEducators } from '@/features/people';
import { useCreateFileCollection, useDeleteFileCollection, useFileCollections, useFileLibrary } from '@/features/files/queries/files';
import { fileCollectionPath, fileLibraryPath } from '@/features/files/lib/library';
import type { FileCollection } from '@/features/files/types';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Input from '@/shared/ui/Input';
import { IconPlus } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { FilteredList } from '@/shared/data-table/FilterBar';
import { useToast } from '@/shared/ui/Toast';
import FileLibraryCard from '../FileLibraryCard';
import styles from './FileCollections.module.css';

// The storage zone's collections (/admin/files/storage), like the Video
// Library's collections page. Create a collection here, then land on its own
// page (FileCollectionDetail) to upload PDFs into it. A PDF belongs to one
// collection, so deleting a collection takes its PDFs with it (to the Bin).
// Collections live only in our database: Bunny Storage has no move, so
// files added on the bunny.net dashboard don't appear here.
export default function FileCollections() {
  // Names collections an educator made (staff without the Educators page just don't see them).
  const educatorName = new Map((useEducators().data ?? []).map((e) => [e._id, e.name]));
  const libraryQuery = useFileLibrary();
  const collectionsQuery = useFileCollections();
  const createCollection = useCreateFileCollection();
  const deleteCollection = useDeleteFileCollection();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const router = useRouter();

  const [pendingDelete, setPendingDelete] = useState<FileCollection | null>(null);
  const [newName, setNewName] = useState('');

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    createCollection.mutate(name, {
      // Straight into the new collection's own page, ready to upload.
      onSuccess: (collection) => {
        setNewName('');
        router.push(fileCollectionPath(collection._id));
      },
      onError: (error) => toast.error(error.message),
    });
  };

  const handleDelete = (collection: FileCollection) => {
    setPendingDelete(null);
    deleteCollection.mutate(collection._id, {
      onSuccess: (result) => undoDelete(result, 'Collection deleted'),
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <div className={styles.page}>
      <Link href={fileLibraryPath} className={styles.back}>
        ← Back to File Library
      </Link>
      <section className={styles.section}>
        <div>
          <h2 className={styles.title}>{libraryQuery.data?.name ?? 'Bunny Storage'}</h2>
          <p className={styles.intro}>
            Collections of PDFs for study materials in this Bunny Storage zone. Create one here, then upload PDFs into it on its own page. Save PowerPoint
            slides as PDF before uploading.
          </p>
        </div>

        <div className={styles.create}>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="New collection name"
            className={styles.createInput}
          />
          <Button onClick={handleCreate} disabled={createCollection.isPending} className={styles.createButton}>
            <IconPlus className={styles.plus} /> Create
          </Button>
        </div>

        <QueryState queries={[collectionsQuery]}>
          {(collections) =>
            collections.length === 0 ? (
              <p className={styles.empty}>No collections yet.</p>
            ) : (
              <FilteredList
                rows={collections}
                searchKeys={['name']}
                filters={[
                  {
                    id: 'empty',
                    label: 'All collections',
                    options: [
                      { value: 'yes', label: 'With files' },
                      { value: 'no', label: 'Empty' },
                    ],
                    test: (collection, v) => collection.fileCount > 0 === (v === 'yes'),
                  },
                ]}
                placeholder="Search collections…"
              >
                {(shown) => (
                  <div className={styles.grid}>
                    {shown.map((collection) => (
                      <FileLibraryCard
                        key={collection._id}
                        name={collection.name}
                        fileCount={collection.fileCount}
                        totalBytes={collection.totalBytes}
                        href={fileCollectionPath(collection._id)}
                        byline={collection.createdByEducatorId ? `Made by ${educatorName.get(collection.createdByEducatorId) ?? 'an educator'}` : undefined}
                        onDelete={() => setPendingDelete(collection)}
                      />
                    ))}
                  </div>
                )}
              </FilteredList>
            )
          }
        </QueryState>
      </section>

      {pendingDelete && (
        <ConfirmDialog
          title="Delete this collection?"
          message={`Its ${pendingDelete.fileCount} PDF${pendingDelete.fileCount === 1 ? '' : 's'} go with it, and you can restore it all from the Bin for 7 days. It's refused while a study material still uses one of them.`}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => handleDelete(pendingDelete)}
        />
      )}
    </div>
  );
}
