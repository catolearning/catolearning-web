import { http } from '@/api/http';
import type { EducatorMedia } from '@/features/educator/types';
import type { LibraryFile } from '@/features/files';
import type { UploadedVideo, Video } from '@/features/library';

/** `as`: an admin looking at that educator's media (read only). */
export const getMedia = (as?: string) => http.get<EducatorMedia>(`/educator/media${as ? `?as=${encodeURIComponent(as)}` : ''}`);

/** Adds a finished upload to their collection (the uploader sends the file straight to Bunny first). */
export const registerVideo = (upload: UploadedVideo) => http.post<Video>('/educator/videos', { videoId: upload.videoId, fileName: upload.fileName });

export const renameVideo = (id: string, fileName: string) => http.patch<Video>(`/educator/videos/${id}`, { fileName });

/** Refused while a lesson uses it. */
export const deleteVideo = (id: string) => http.delete(`/educator/videos/${id}`);

export function uploadFile(file: File, onProgress: (percent: number) => void) {
  const form = new FormData();
  form.append('file', file);
  return http.upload<LibraryFile>('/educator/files', form, onProgress);
}

export const renameFile = (id: string, title: string) => http.patch<LibraryFile>(`/educator/files/${id}`, { title });

/** Refused while a lesson shows it. */
export const deleteFile = (id: string) => http.delete(`/educator/files/${id}`);
