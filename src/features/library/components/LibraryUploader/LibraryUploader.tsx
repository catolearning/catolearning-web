'use client';

import { useState, type DragEvent } from 'react';
import { useBunnyUploadQueue } from '@/features/library/hooks/useBunnyUploadQueue';
import { IconUpload } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import type { UploadedVideo } from '@/features/library/services/videos';
import styles from './LibraryUploader.module.css';

// Dropzone used on a library's own page (LibraryDetail) to upload videos
// straight into it. Supports selecting multiple files at once — each one
// uploads independently and lands in the library as soon as it's ready,
// while the dropzone itself stays available to queue up more. Accepts an
// actual OS drag-and-drop, not just click-to-browse — a dashed box that
// only responds to clicks isn't really a dropzone.
interface LibraryUploaderProps {
  libraryId: string;
  onUploaded: (upload: UploadedVideo) => void;
  label?: string;
  /** 'educator': uploads into the educator's own collection through their panel's API. */
  scope?: 'admin' | 'educator';
}

export default function LibraryUploader({ libraryId, onUploaded, label = 'Upload videos to collection', scope = 'admin' }: LibraryUploaderProps) {
  const [dragOver, setDragOver] = useState(false);
  const { uploads, addFiles, retry } = useBunnyUploadQueue(libraryId, onUploaded, scope);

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
        <p className={styles.hint}>Drag and drop, or click to browse</p>
        <input
          type="file"
          accept="video/*"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
          className={styles.fileInput}
        />
      </label>

      {uploads.map((upload) => (
        <div key={upload.id} className={styles.upload}>
          <span className={styles.fileName} title={upload.fileName}>
            {upload.fileName}
          </span>

          {upload.phase === 'uploading' && (
            <>
              <div className={styles.track}>
                <div className={styles.fill} style={{ width: `${upload.progress}%` }} />
              </div>
              <span className={styles.percent}>{upload.progress}%</span>
            </>
          )}

          {upload.phase === 'processing' && (
            <div className={cx(styles.status, styles.processing)}>
              <span className={styles.spinner} />
              <span>Processing on Bunny…</span>
            </div>
          )}

          {upload.phase === 'failed' && (
            <div className={cx(styles.status, styles.failed)}>
              <span className={styles.dot} />
              <span className={styles.failedText}>Encoding failed</span>
              <button type="button" onClick={() => retry(upload.id)} className={styles.retry}>
                Retry
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
