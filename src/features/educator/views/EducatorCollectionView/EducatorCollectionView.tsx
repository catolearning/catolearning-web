'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { FileUploader } from '@/features/files';
import { LibraryUploader, thumbnailStyle, type UploadedVideo } from '@/features/library';
import MediaRow from '@/features/educator/components/MediaRow';
import {
  useDeleteCollection,
  useDeleteFile,
  useDeleteVideo,
  useEducatorLibrary,
  useRegisterVideo,
  useRenameCollection,
  useRenameFile,
  useRenameVideo,
  useUploadEducatorFile,
} from '@/features/educator/queries/media';
import type { CollectionKind } from '@/features/educator/services/media';
import type { EducatorLibrary } from '@/features/educator/types';
import { formatDurationShort, formatFileSize } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import EmptyState from '@/shared/ui/EmptyState';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from '../EducatorMediaView.module.css';

const BASE = { video: '/educator/videos', file: '/educator/files' } as const;
const STATUS_NOTE = { uploading: 'Uploading…', processing: 'Processing on Bunny…', failed: 'Encoding failed. Delete it and upload it again.' } as const;

// One collection: upload into it when they may, and their items with their approval. They rename and
// delete only their own uploads (if allowed), and only a collection they made, once it's empty.
export default function EducatorCollectionView({ kind, id }: { kind: CollectionKind; id: string }) {
  const libraryQuery = useEducatorLibrary();
  return (
    <QueryState queries={[libraryQuery]}>
      {(library) => {
        const found = kind === 'video' ? library.videoCollections.find((c) => c._id === id) : library.fileCollections.find((c) => c._id === id);
        return found ? <Collection kind={kind} library={library} id={id} /> : <EmptyState>Collection not found.</EmptyState>;
      }}
    </QueryState>
  );
}

function Collection({ kind, library, id }: { kind: CollectionKind; library: EducatorLibrary; id: string }) {
  const toast = useToast();
  const router = useRouter();
  const videoCollection = library.videoCollections.find((c) => c._id === id);
  const fileCollection = library.fileCollections.find((c) => c._id === id);
  const collection = (videoCollection ?? fileCollection)!;
  const count = videoCollection ? videoCollection.videos.length : fileCollection!.files.length;
  const { canEditOwnUploads } = library.abilities;
  const rename = useRenameCollection();
  const remove = useDeleteCollection();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(collection.name);
  const [deleting, setDeleting] = useState(false);
  // Their own uploads: changeable with the switch on; a rejected one can always be cleared away.
  const may = (item: { uploadedByMe: boolean; approval: string }) => item.uploadedByMe && (canEditOwnUploads || item.approval === 'rejected');

  return (
    <div className={styles.page}>
      <Link href={BASE[kind]} className={styles.back}>
        {kind === 'video' ? '← Video Library' : '← File Library'}
      </Link>
      <header className={styles.collectionHead}>
        {naming ? (
          <form
            className={styles.rename}
            onSubmit={(e) => {
              e.preventDefault();
              rename.mutate({ kind, id, name: name.trim() }, { onSuccess: () => setNaming(false), onError: (error) => toast.error(error.message) });
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus aria-label="Collection name" />
            <Button type="submit" size="sm" disabled={rename.isPending || !name.trim()}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => (setNaming(false), setName(collection.name))}>
              Cancel
            </Button>
          </form>
        ) : (
          <h2 className={styles.title}>{collection.name}</h2>
        )}
        <span className={styles.badges}>
          <Badge tone={collection.createdByMe ? 'info' : 'neutral'}>{collection.createdByMe ? 'Made by you' : 'Shared by an admin'}</Badge>
          <Badge tone={collection.canUpload ? 'success' : 'neutral'}>{collection.canUpload ? 'You can upload' : 'Use only'}</Badge>
        </span>
        {collection.createdByMe && !naming && (
          <span className={styles.headActions}>
            <Button size="sm" variant="ghost" onClick={() => setNaming(true)}>
              Rename
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDeleting(true)} disabled={count > 0} title={count ? 'Empty it first' : undefined}>
              Delete
            </Button>
          </span>
        )}
      </header>

      {kind === 'video' && videoCollection && (
        <Videos collection={videoCollection} canUpload={collection.canUpload && library.uploadsReady} may={may} uploadsNeedApproval={library.abilities.uploadsNeedApproval} />
      )}
      {kind === 'file' && fileCollection && <Files collection={fileCollection} may={may} uploadsNeedApproval={library.abilities.uploadsNeedApproval} />}

      {deleting && (
        <ConfirmDialog
          title="Delete this collection?"
          message="It’s empty, so nothing else goes with it."
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            setDeleting(false);
            remove.mutate({ kind, id }, { onSuccess: () => router.push(BASE[kind]), onError: (error) => toast.error(error.message) });
          }}
        />
      )}
    </div>
  );
}

type Item = { uploadedByMe: boolean; approval: string };

function Videos({
  collection,
  canUpload,
  may,
  uploadsNeedApproval,
}: {
  collection: EducatorLibrary['videoCollections'][number];
  canUpload: boolean;
  may: (item: Item) => boolean;
  uploadsNeedApproval: boolean;
}) {
  const toast = useToast();
  const register = useRegisterVideo();
  const rename = useRenameVideo();
  const remove = useDeleteVideo();
  const registerVideo = register.mutate;
  const onUploaded = useCallback(
    (upload: UploadedVideo) =>
      registerVideo(upload, {
        onSuccess: () => toast.success(uploadsNeedApproval ? `“${upload.fileName}” is uploaded and waits for an admin’s approval` : `“${upload.fileName}” is ready to use`),
        onError: (e) => toast.error(e.message),
      }),
    [registerVideo, toast, uploadsNeedApproval]
  );
  return (
    <>
      {canUpload && <LibraryUploader libraryId={collection._id} scope="educator" onUploaded={onUploaded} label="Upload videos to this collection" />}
      {collection.videos.length ? (
        <ul className={styles.list}>
          {collection.videos.map((v) => (
            <MediaRow
              key={v._id}
              noun="video"
              title={v.fileName}
              meta={`${formatDurationShort(Math.round(v.durationSeconds / 60))} · ${formatFileSize(v.fileSizeBytes)}${v.uploadedByMe ? ' · uploaded by you' : ''}`}
              thumbnail={thumbnailStyle(v)}
              note={v.status === 'ready' ? undefined : STATUS_NOTE[v.status]}
              approval={v.uploadedByMe ? v.approval : undefined}
              approvalNote={v.approvalNote}
              onRename={may(v) && v.approval !== 'rejected' ? (name) => rename.mutateAsync({ id: v._id, name }) : undefined}
              onDelete={may(v) ? () => remove.mutateAsync(v._id) : undefined}
            />
          ))}
        </ul>
      ) : (
        <p className={styles.lead}>No videos here yet.</p>
      )}
    </>
  );
}

function Files({
  collection,
  may,
  uploadsNeedApproval,
}: {
  collection: EducatorLibrary['fileCollections'][number];
  may: (item: Item) => boolean;
  uploadsNeedApproval: boolean;
}) {
  const toast = useToast();
  const upload = useUploadEducatorFile();
  const rename = useRenameFile();
  const remove = useDeleteFile();
  return (
    <>
      {collection.canUpload && (
        <FileUploader
          label="Upload PDFs to this collection"
          upload={(file, onProgress) => upload.mutateAsync({ collectionId: collection._id, file, onProgress })}
          onUploaded={(title) => toast.success(uploadsNeedApproval ? `“${title}” is uploaded and waits for an admin’s approval` : `“${title}” is ready to use`)}
        />
      )}
      {collection.files.length ? (
        <ul className={styles.list}>
          {collection.files.map((f) => (
            <MediaRow
              key={f._id}
              noun="PDF"
              title={f.title}
              meta={`${formatFileSize(f.sizeBytes)}${f.uploadedByMe ? ' · uploaded by you' : ''}`}
              approval={f.uploadedByMe ? f.approval : undefined}
              approvalNote={f.approvalNote}
              onRename={may(f) && f.approval !== 'rejected' ? (name) => rename.mutateAsync({ id: f._id, name }) : undefined}
              onDelete={may(f) ? () => remove.mutateAsync(f._id) : undefined}
            />
          ))}
        </ul>
      ) : (
        <p className={styles.lead}>No PDFs here yet.</p>
      )}
    </>
  );
}
