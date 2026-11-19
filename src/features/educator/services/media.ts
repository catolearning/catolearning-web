import { http } from '@/api/http';
import type { EducatorLibrary } from '@/features/educator/types';
import type { LibraryFile } from '@/features/files';
import type { UploadedVideo, Video } from '@/features/library';

/** `as`: an admin looking at that educator's view of the libraries (read only). */
export const getLibrary = (as?: string) => http.get<EducatorLibrary>(`/educator/library${as ? `?as=${encodeURIComponent(as)}` : ''}`);

export type CollectionKind = 'video' | 'file';
const collectionsPath = (kind: CollectionKind) => (kind === 'video' ? '/educator/video-collections' : '/educator/file-collections');

/** A collection of their own (their Create collections switch must be on). */
export const createCollection = (kind: CollectionKind, name: string) => http.post<{ _id: string; name: string }>(collectionsPath(kind), { name });
export const renameCollection = (kind: CollectionKind, id: string, name: string) => http.patch<{ _id: string; name: string }>(`${collectionsPath(kind)}/${id}`, { name });
/** Only an empty one they made. */
export const deleteCollection = (kind: CollectionKind, id: string) => http.delete(`${collectionsPath(kind)}/${id}`);

/** Marks a finished upload ready (the uploader sends the file straight to Bunny first). */
export const registerVideo = (upload: UploadedVideo) => http.post<Video>('/educator/videos', { videoId: upload.videoId, fileName: upload.fileName });

export const renameVideo = (id: string, fileName: string) => http.patch<Video>(`/educator/videos/${id}`, { fileName });

/** Refused while a lesson uses it. */
export const deleteVideo = (id: string) => http.delete(`/educator/videos/${id}`);

export function uploadFile(collectionId: string, file: File, onProgress: (percent: number) => void) {
  const form = new FormData();
  form.append('file', file);
  form.append('collectionId', collectionId);
  return http.upload<LibraryFile>('/educator/files', form, onProgress);
}

export const renameFile = (id: string, title: string) => http.patch<LibraryFile>(`/educator/files/${id}`, { title });

/** Refused while a study material uses it. */
export const deleteFile = (id: string) => http.delete(`/educator/files/${id}`);
