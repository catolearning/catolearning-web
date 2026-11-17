'use client';

import { useState, type DragEvent } from 'react';
import { useUploadFile } from '@/features/files/queries/files';
import { IconUpload } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './FileUploader.module.css';

interface UploadEntry {
  id: number;
  file: File;
  phase: 'uploading' | 'saving' | 'failed';
  progress: number;
  error?: string;
}

let uploadCounter = 0;

// Dropzone on a collection's own page, like LibraryUploader: drop or pick
// several PDFs at once. Each uploads on its own with a progress bar, lands in
// the collection as soon as it's stored on Bunny, and drops out of the list;
// a failed one stays with its reason and a Retry.
interface FileUploaderProps {
  collectionId?: string;
  onUploaded: (title: string) => void;
  /** Sends one PDF somewhere else than the admin's collection (an educator's own, from their panel). */
  upload?: (file: File, onProgress: (percent: number) => void) => Promise<{ title: string }>;
  label?: string;
}

export default function FileUploader({ collectionId, onUploaded, upload: uploadTo, label = 'Upload PDFs to this collection' }: FileUploaderProps) {
  const [dragOver, setDragOver] = useState(false);
  const [uploads, setUploads] = useState<UploadEntry[]>([]);
  const upload = useUploadFile();
  const send = (file: File, onProgress: (percent: number) => void) =>
    uploadTo ? uploadTo(file, onProgress) : upload.mutateAsync({ collectionId: collectionId!, file, onProgress });

  const patch = (id: number, changes: Partial<UploadEntry>) => setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...changes } : u)));

  const runOne = (entry: UploadEntry) =>
    // Once the bytes are sent, the server is still passing them on to Bunny Storage.
    send(entry.file, (progress) => patch(entry.id, progress >= 100 ? { progress, phase: 'saving' } : { progress }))
      .then((saved) => {
        setUploads((prev) => prev.filter((u) => u.id !== entry.id));
        onUploaded(saved.title);
      })
      .catch((error: Error) => patch(entry.id, { phase: 'failed', error: error.message }));

  // A copy first: the input is cleared right after, which empties its FileList.
  const addFiles = (list: FileList | null) => {
    const entries: UploadEntry[] = Array.from(list ?? []).map((file) => ({ id: uploadCounter++, file, phase: 'uploading', progress: 0 }));
    if (!entries.length) return;
    setUploads((prev) => [...prev, ...entries]);
    entries.forEach(runOne);
  };

  const retry = (entry: UploadEntry) => {
    const reset = { ...entry, phase: 'uploading' as const, progress: 0, error: undefined };
    patch(entry.id, reset);
    runOne(reset);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  };

  return (
    <div className={styles.root}>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={cx(styles.dropzone, dragOver && styles.dragOver)}
      >
        <div className={styles.iconWrap}>
          <IconUpload className={styles.icon} />
        </div>
        <p className={styles.label}>{label}</p>
        <p className={styles.hint}>Drag and drop, or click to browse · PDF only, up to 50 MB each</p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
          className={styles.fileInput}
        />
      </label>

      {uploads.map((entry) => (
        <div key={entry.id} className={styles.upload}>
          <span className={styles.fileName} title={entry.file.name}>
            {entry.file.name}
          </span>

          {entry.phase === 'uploading' && (
            <>
              <div className={styles.track}>
                <div className={styles.fill} style={{ width: `${entry.progress}%` }} />
              </div>
              <span className={styles.percent}>{entry.progress}%</span>
            </>
          )}

          {entry.phase === 'saving' && (
            <div className={cx(styles.status, styles.processing)}>
              <span className={styles.spinner} />
              <span>Saving to Bunny Storage…</span>
            </div>
          )}

          {entry.phase === 'failed' && (
            <div className={cx(styles.status, styles.failed)}>
              <span className={styles.dot} />
              <span className={styles.failedText} title={entry.error}>
                {entry.error || 'Upload failed'}
              </span>
              <button type="button" onClick={() => retry(entry)} className={styles.retry}>
                Retry
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
