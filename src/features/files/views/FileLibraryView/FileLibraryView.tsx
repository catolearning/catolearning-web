'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCreateFileCollection, useDeleteFileCollection, useFileCollections } from '@/features/files/queries/files';
import type { FileCollection } from '@/features/files/types';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { IconFile, IconPlus, IconTrash } from '@/shared/ui/icons';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import { formatFileSize } from '@/shared/lib/format';
import styles from './FileLibraryView.module.css';
import { useUndoDelete } from '@/features/bin';

// The File Library's collections (/admin/files), laid out like the Video
// Library's. Create one, then upload PDFs into it on its own page; lessons
// pick their notes and slides from here.
export default function FileLibraryView() {
  const collectionsQuery = useFileCollections();
  const createCollection = useCreateFileCollection();
  const deleteCollection = useDeleteFileCollection();
  const router = useRouter();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<FileCollection | null>(null);

  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    createCollection.mutate(trimmed, {
      // Straight into the new collection, ready to upload.
      onSuccess: (collection) => {
        setName('');
        router.push(`/admin/files/${collection._id}`);
      },
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <div className={styles.page}>
      <div>
        <h2 className={styles.title}>File Library</h2>
        <p className={styles.intro}>
          PDF notes and slides for lessons, kept privately on Bunny Storage. Group them in collections, then attach them to lessons in the course editor.
          Students can only read them in the lesson player; they can&apos;t download them. Save PowerPoint slides as PDF before uploading.
        </p>
      </div>

      <div className={styles.create}>
        <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="New collection name" className={styles.createInput} />
        <Button onClick={create} disabled={createCollection.isPending}>
          <IconPlus className={styles.plus} /> Create
        </Button>
      </div>

      <QueryState queries={[collectionsQuery]}>
        {(collections) =>
          collections.length ? (
            <ul className={styles.grid}>
              {collections.map((c) => (
                <li key={c._id} className={styles.card}>
                  <span className={styles.cover} aria-hidden>
                    <IconFile className={styles.coverIcon} />
                  </span>
                  <div className={styles.cardBody}>
                    <Link href={`/admin/files/${c._id}`} className={styles.cardLink}>
                      {c.name}
                    </Link>
                    <p className={styles.cardMeta}>
                      {c.fileCount} file{c.fileCount === 1 ? '' : 's'}
                      {c.totalBytes > 0 && ` · ${formatFileSize(c.totalBytes)}`}
                    </p>
                  </div>
                  <button type="button" className={styles.delete} onClick={() => setDeleting(c)} aria-label={`Delete ${c.name}`}>
                    <IconTrash className={styles.deleteIcon} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>No collections yet. Create one to start uploading PDFs.</p>
          )
        }
      </QueryState>

      {deleting && (
        <ConfirmDialog
          title="Delete this collection?"
          message={deleting.fileCount ? `It still holds ${deleting.fileCount} file(s). Move or delete them first.` : 'The empty collection moves to the Bin, where you can restore it for 7 days.'}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const target = deleting;
            setDeleting(null);
            deleteCollection.mutate(target._id, {
              onSuccess: (result) => undoDelete(result, 'Collection deleted'),
              onError: (error) => toast.error(error.message),
            });
          }}
        />
      )}
    </div>
  );
}
