'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { useUndoDelete } from '@/features/bin';
import { useDeleteFile, useDeleteFileCollection, useFileCollection, useFileLibrary, useFiles, useRenameFileCollection, useReorderFiles } from '@/features/files/queries/files';
import { fileCollectionsPath } from '@/features/files/lib/library';
import type { FileCollection, LibraryFile } from '@/features/files/types';
import Card from '@/shared/ui/Card';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import EmptyState from '@/shared/ui/EmptyState';
import { IconTrash } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import FilterBar, { dateFilter, useListSearch, type ListFilter } from '@/shared/data-table/FilterBar';
import { useToast } from '@/shared/ui/Toast';
import { formatFileSize } from '@/shared/lib/format';
import FileCover from '../FileCover';
import FileSettingsDrawer from '../FileSettingsDrawer';
import FileUploader from '../FileUploader';
import SortableFileCard from '../SortableFileCard';
import styles from './FileCollectionDetail.module.css';
import FileCollectionSharing from '@/features/files/components/FileCollectionSharing';

// Mirrors the video grid's filters (LibraryDetail).
const FILE_FILTERS: ListFilter<LibraryFile>[] = [
  {
    id: 'used',
    label: 'Used or unused',
    options: [
      { value: 'yes', label: 'Used in a study material' },
      { value: 'no', label: 'Not used yet' },
    ],
    test: (f, value) => f.usedIn > 0 === (value === 'yes'),
  },
  dateFilter((f) => f.createdAt, 'Uploaded any time'),
];

// One collection's own page (/admin/files/storage/[collectionId]), like a
// video collection's: a stacked cover with its name (click to rename), the
// upload dropzone, then its PDFs as a grid you reorder by dragging. ⚙ opens
// a PDF's settings (title, collection, preview). A PDF belongs to one
// collection, so deleting it here sends it to the Bin, and after 7 days it's
// deleted from Bunny Storage too.
export default function FileCollectionDetail({ collectionId }: { collectionId: string }) {
  const collectionQuery = useFileCollection(collectionId);
  const filesQuery = useFiles(collectionId);
  const libraryQuery = useFileLibrary();
  const libraryName = libraryQuery.data?.name ?? 'Bunny Storage';

  // A deleted (or mistyped) collection answers 404: show "not found", like the Video Library.
  if (collectionQuery.isError) {
    return (
      <div className={styles.notFound}>
        <EmptyState>Collection not found.</EmptyState>
        <Link href={fileCollectionsPath} className={styles.back}>
          Back to {libraryName}
        </Link>
      </div>
    );
  }

  return (
    <QueryState queries={[collectionQuery, filesQuery]}>
      {(collection, files) => <CollectionPage key={collection._id} collection={collection} files={files} libraryName={libraryName} />}
    </QueryState>
  );
}

function CollectionPage({ collection, files, libraryName }: { collection: FileCollection; files: LibraryFile[]; libraryName: string }) {
  const router = useRouter();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const rename = useRenameFileCollection();
  const reorder = useReorderFiles();
  const deleteCollection = useDeleteFileCollection();
  const deleteFile = useDeleteFile();

  const [managing, setManaging] = useState<LibraryFile | null>(null);
  const [pendingDeleteFile, setPendingDeleteFile] = useState<LibraryFile | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const items = [...files].sort((a, b) => a.position - b.position);
  const list = useListSearch(items, { searchKeys: ['title', 'fileName'], filters: FILE_FILTERS });
  const visibleItems = list.filtered;
  const totalBytes = items.reduce((sum, f) => sum + f.sizeBytes, 0);

  const onError = (error: Error) => toast.error(error.message);

  const renameCollection = (name: string) => {
    if (name && name !== collection.name) rename.mutate({ id: collection._id, name }, { onError });
  };

  // Leave first: once deleted, this page's own query 404s and unmounts it,
  // which would drop per-call mutate() callbacks.
  const handleDeleteCollection = () => {
    setConfirmingDelete(false);
    deleteCollection.mutateAsync(collection._id).then((result) => {
      router.push(fileCollectionsPath);
      undoDelete(result, 'Collection deleted');
    }, onError);
  };

  const handleDeleteFile = (file: LibraryFile) => {
    setPendingDeleteFile(null);
    deleteFile.mutate(file._id, { onSuccess: (result) => undoDelete(result, 'File deleted'), onError });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = items.map((f) => f._id);
    const fileIds = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    reorder.mutate({ collectionId: collection._id, fileIds }, { onError });
  };

  return (
    <div className={styles.page}>
      <Link href={fileCollectionsPath} className={styles.back}>
        ← Back to {libraryName}
      </Link>

      <div className={styles.header}>
        <FileCover hasFiles={items.length > 0} size="lg" className={styles.cover} />
        <div className={styles.meta}>
          <input
            key={collection.name}
            defaultValue={collection.name}
            onBlur={(e) => renameCollection(e.target.value.trim())}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label="Collection name"
            className={styles.name}
          />
          <p className={styles.stats}>
            {items.length} PDF{items.length === 1 ? '' : 's'}
            {totalBytes > 0 && ` · ${formatFileSize(totalBytes)}`}
          </p>
          <button type="button" onClick={() => setConfirmingDelete(true)} className={styles.deleteCollection}>
            <IconTrash className={styles.trash} /> Delete collection
          </button>
        </div>
        <div className={styles.uploader}>
          <FileUploader collectionId={collection._id} onUploaded={(title) => toast.success(`"${title}" uploaded to collection`)} />
        </div>
      </div>

      {/* Which educators see it in their panel, and whether they can upload to it. */}
      <FileCollectionSharing collectionId={collection._id} createdByEducatorId={collection.createdByEducatorId} />

      <Card as="section" padding="md" className={styles.files}>
        <div className={styles.filesHeader}>
          <h2 className={styles.title}>Files</h2>
        </div>
        {items.length > 0 && <FilterBar state={list} placeholder="Search files…" />}
        {items.length === 0 && <p className={styles.empty}>No PDFs in this collection yet.</p>}
        {items.length > 0 && visibleItems.length === 0 && <p className={styles.empty}>No files match. Try other words or clear the filters.</p>}
        {visibleItems.length > 0 && (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleItems.map((f) => f._id)} strategy={rectSortingStrategy}>
              <div className={styles.grid}>
                {visibleItems.map((f) => (
                  <SortableFileCard key={f._id} file={f} index={items.indexOf(f)} onManage={() => setManaging(f)} onDelete={() => setPendingDeleteFile(f)} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </Card>

      {managing && <FileSettingsDrawer file={managing} onClose={() => setManaging(null)} />}

      {pendingDeleteFile && (
        <ConfirmDialog
          title="Delete this file?"
          message={
            pendingDeleteFile.usedIn
              ? `It's in ${pendingDeleteFile.usedIn} study material${pendingDeleteFile.usedIn === 1 ? '' : 's'}. Remove it from there first.`
              : `"${pendingDeleteFile.title}" moves to the Bin, where you can restore it for 7 days. After that it's deleted from Bunny Storage too.`
          }
          onCancel={() => setPendingDeleteFile(null)}
          onConfirm={() => handleDeleteFile(pendingDeleteFile)}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this collection?"
          message={`Its ${items.length} PDF${items.length === 1 ? '' : 's'} go${items.length === 1 ? 'es' : ''} with it. You can restore it all from the Bin for 7 days. It's refused while a study material still uses one of them.`}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={handleDeleteCollection}
        />
      )}
    </div>
  );
}
