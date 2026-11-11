'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { DocumentViewer } from '@/features/enrollments';
import {
  fileContentLoader,
  useDeleteFile,
  useFileCollection,
  useFileCollections,
  useFiles,
  useRenameFileCollection,
  useUpdateFile,
  useUploadFile,
} from '@/features/files/queries/files';
import type { FileCollection, LibraryFile } from '@/features/files/types';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { IconTrash, IconUpload } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import { formatDate, formatFileSize } from '@/shared/lib/format';
import styles from './FileCollectionView.module.css';
import { useUndoDelete } from '@/features/bin';

interface Upload {
  name: string;
  state: 'uploading' | 'done' | 'failed';
  error?: string;
}

function Collection({ collection, collections }: { collection: FileCollection; collections: FileCollection[] }) {
  const filesQuery = useFiles(collection._id);
  const upload = useUploadFile();
  const update = useUpdateFile();
  const remove = useDeleteFile();
  const rename = useRenameFileCollection();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const input = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [previewing, setPreviewing] = useState<LibraryFile | null>(null);
  const [deleting, setDeleting] = useState<LibraryFile | null>(null);
  const [name, setName] = useState(collection.name);

  // One file at a time: each goes through the server to Bunny Storage.
  const uploadFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (input.current) input.current.value = '';
    setUploads(files.map((f) => ({ name: f.name, state: 'uploading' })));
    for (const [i, file] of files.entries()) {
      try {
        await upload.mutateAsync({ collectionId: collection._id, file });
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, state: 'done' } : x)));
      } catch (error) {
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, state: 'failed', error: error instanceof Error ? error.message : 'Upload failed' } : x)));
      }
    }
  };

  const saveTitle = (file: LibraryFile, title: string) => {
    if (!title.trim() || title.trim() === file.title) return;
    update.mutate({ id: file._id, patch: { title: title.trim() } }, { onError: (error) => toast.error(error.message) });
  };

  const saveName = () => {
    if (!name.trim() || name.trim() === collection.name) return setName(collection.name);
    rename.mutate({ id: collection._id, name: name.trim() }, { onError: (error) => toast.error(error.message) });
  };

  return (
    <div className={styles.page}>
      <Link href="/admin/files" className={styles.back}>
        ← Back to File Library
      </Link>

      <div className={styles.header}>
        <input className={styles.name} value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label="Collection name" />
        <Button onClick={() => input.current?.click()} disabled={upload.isPending}>
          <IconUpload className={styles.icon} /> {upload.isPending ? 'Uploading…' : 'Upload PDFs'}
        </Button>
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => uploadFiles(e.target.files)} />
      </div>
      <p className={styles.meta}>
        {collection.fileCount} file{collection.fileCount === 1 ? '' : 's'}
        {collection.totalBytes > 0 && ` · ${formatFileSize(collection.totalBytes)}`} · PDF only, up to 50 MB each
      </p>

      {uploads.length > 0 && (
        <ul className={styles.uploads} aria-live="polite">
          {uploads.map((u, i) => (
            <li key={`${u.name}-${i}`} className={styles[u.state]}>
              {u.state === 'uploading' ? 'Uploading' : u.state === 'done' ? 'Uploaded' : 'Failed'}: {u.name}
              {u.error && ` (${u.error})`}
            </li>
          ))}
        </ul>
      )}

      <QueryState queries={[filesQuery]}>
        {(files) =>
          files.length ? (
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Size</th>
                    <th scope="col">Uploaded</th>
                    <th scope="col">Used in</th>
                    <th scope="col">Collection</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr key={file._id}>
                      <td>
                        <span className={styles.badge} aria-hidden>
                          PDF
                        </span>
                        <input
                          className={styles.title}
                          defaultValue={file.title}
                          key={file.title}
                          onBlur={(e) => saveTitle(file, e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                          aria-label={`Title of ${file.fileName}`}
                          title={file.fileName}
                        />
                      </td>
                      <td className={styles.nowrap}>{formatFileSize(file.sizeBytes)}</td>
                      <td className={styles.nowrap}>{formatDate(file.createdAt)}</td>
                      <td className={styles.nowrap}>{file.usedIn ? `${file.usedIn} lesson${file.usedIn === 1 ? '' : 's'}` : '—'}</td>
                      <td>
                        <select
                          className={styles.select}
                          value={file.collectionId}
                          onChange={(e) =>
                            update.mutate(
                              { id: file._id, patch: { collectionId: e.target.value } },
                              { onSuccess: () => toast.success('File moved'), onError: (error) => toast.error(error.message) },
                            )
                          }
                          aria-label={`Move ${file.title} to another collection`}
                        >
                          {collections.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={styles.actions}>
                        <Button size="sm" variant="secondary" onClick={() => setPreviewing(file)}>
                          Preview
                        </Button>
                        <button type="button" className={styles.delete} onClick={() => setDeleting(file)} aria-label={`Delete ${file.title}`}>
                          <IconTrash className={styles.icon} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.empty}>No files yet. Upload PDFs to this collection.</p>
          )
        }
      </QueryState>

      {previewing && <DocumentViewer key={previewing._id} load={fileContentLoader(previewing._id)} title={previewing.title} onClose={() => setPreviewing(null)} />}

      {deleting && (
        <ConfirmDialog
          title="Delete this file?"
          message={
            deleting.usedIn
              ? `It's attached to ${deleting.usedIn} lesson(s). Remove it from those lessons first.`
              : `"${deleting.title}" moves to the Bin, where you can restore it for 7 days. After that it's deleted from Bunny Storage.`
          }
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const target = deleting;
            setDeleting(null);
            remove.mutate(target._id, { onSuccess: (result) => undoDelete(result, 'File deleted'), onError: (error) => toast.error(error.message) });
          }}
        />
      )}
    </div>
  );
}

// One collection's PDFs (/admin/files/[collectionId]): upload several at
// once, rename (lessons follow), move to another collection, preview in the
// students' protected viewer, or delete unused ones.
export default function FileCollectionView({ collectionId }: { collectionId: string }) {
  const collectionQuery = useFileCollection(collectionId);
  const collectionsQuery = useFileCollections();
  return (
    <QueryState queries={[collectionQuery, collectionsQuery]}>
      {(collection, collections) => <Collection key={collection._id} collection={collection} collections={collections} />}
    </QueryState>
  );
}
