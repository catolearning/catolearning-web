'use client';

import { useCallback, useState } from 'react';
import { uploadVideoFile, type UploadedVideo } from '@/features/library/services/videos';

export interface UploadEntry {
  id: string;
  file: File;
  fileName: string;
  phase: 'uploading' | 'processing' | 'failed';
  progress: number;
}

let uploadCounter = 0;

// Drives one or more concurrent uploads through the video service, each
// tracked as its own entry instead of a single scalar slot — so picking
// several files at once uploads them all in parallel rather than the last
// one silently clobbering the others. onReady fires once per file, as soon
// as that file finishes; finished entries drop out of the list.
export function useBunnyUploadQueue(libraryId: string, onReady: (video: UploadedVideo) => void, scope: 'admin' | 'educator' = 'admin') {
  const [uploads, setUploads] = useState<UploadEntry[]>([]);

  const patch = useCallback(
    (id: string, changes: Partial<UploadEntry>) => setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...changes } : u))),
    []
  );

  const runOne = useCallback(
    (upload: UploadEntry) => {
      uploadVideoFile(upload.file, {
        libraryId,
        scope,
        onProgress: (progress) => patch(upload.id, { progress }),
        onProcessing: () => patch(upload.id, { phase: 'processing' }),
      })
        .then((result) => {
          onReady(result);
          setUploads((prev) => prev.filter((u) => u.id !== upload.id));
        })
        .catch(() => patch(upload.id, { phase: 'failed' }));
    },
    [libraryId, onReady, patch, scope]
  );

  const addFiles = (files: FileList | File[] | null) => {
    const newUploads: UploadEntry[] = Array.from(files ?? []).map((file) => ({
      id: `upload_${uploadCounter++}`,
      file,
      fileName: file.name,
      phase: 'uploading',
      progress: 0,
    }));
    if (newUploads.length === 0) return;
    setUploads((prev) => [...prev, ...newUploads]);
    newUploads.forEach(runOne);
  };

  const retry = (id: string) => {
    const upload = uploads.find((u) => u.id === id);
    if (!upload) return;
    const reset = { ...upload, phase: 'uploading' as const, progress: 0 };
    patch(id, reset);
    runOne(reset);
  };

  return { uploads, addFiles, retry };
}
