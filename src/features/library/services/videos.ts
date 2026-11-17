import * as tus from 'tus-js-client';
import type { Video, VideoPatch, VideoStatus } from '@/features/library/types';
import { http } from '@/api/http';

// Video pool + Bunny Stream. Uploads go straight from the browser to Bunny
// over TUS with short-lived credentials from the server; the Bunny API key
// and token-signing key never reach the browser.

export interface VideoFilters {
  /** Only the videos in this library (unordered — order lives on the library). */
  libraryId?: string;
}

export const listVideos = (filters: VideoFilters = {}) => http.get<Video[]>('/videos', { libraryId: filters.libraryId });

export interface UploadedVideo {
  videoId: string;
  fileName: string;
  durationSeconds: number;
  fileSizeBytes: number;
}

// Registers a finished upload as a pool video and appends it to the library.
export const addVideoToLibrary = (libraryId: string, upload: UploadedVideo) =>
  http.post<Video>(`/libraries/${libraryId}/videos`, { videoId: upload.videoId, fileName: upload.fileName });

export const updateVideo = (id: string, patch: VideoPatch) => http.patch<Video>(`/videos/${id}`, patch);

export const deleteVideo = (id: string) => http.delete(`/videos/${id}`);

// ---- Captions --------------------------------------------------------------

export interface CaptionUpload {
  file: File;
  language: string;
  label: string;
}

/** Uploads a WebVTT/SRT file to Bunny; one track per language. */
export function addCaption(id: string, { file, language, label }: CaptionUpload) {
  const form = new FormData();
  form.append('file', file);
  form.append('language', language);
  form.append('label', label);
  return http.post<Video>(`/videos/${id}/captions`, form);
}

export const deleteCaption = (id: string, language: string) => http.delete<Video>(`/videos/${id}/captions/${language}`);

// ---- Upload pipeline -----------------------------------------------------

export interface UploadCallbacks {
  /** The library (Bunny collection) the video is uploaded into. */
  libraryId: string;
  onProgress: (percent: number) => void;
  onProcessing: () => void;
  /** 'educator': through the educator panel's API, into their own collection (libraryId is then unused). */
  scope?: 'admin' | 'educator';
}

interface UploadCredentials {
  libraryId: string;
  videoId: string;
  expires: number;
  signature: string;
}

const TUS_ENDPOINT = 'https://video.bunnycdn.com/tusupload';
const POLL_INTERVAL_MS = 3000;
const ENCODING_TIMEOUT_MS = 60 * 60 * 1000;

function tusUpload(file: File, credentials: UploadCredentials, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    new tus.Upload(file, {
      endpoint: TUS_ENDPOINT,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        AuthorizationSignature: credentials.signature,
        AuthorizationExpire: String(credentials.expires),
        VideoId: credentials.videoId,
        LibraryId: credentials.libraryId,
      },
      metadata: { filetype: file.type, title: file.name },
      onProgress: (sent, total) => onProgress(Math.round((sent / total) * 100)),
      onError: reject,
      onSuccess: () => resolve(),
    }).start();
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForEncoding(videoId: string, base: string) {
  const deadline = Date.now() + ENCODING_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const video = await http.get<{ status: VideoStatus; durationSeconds: number; fileSizeBytes: number }>(`${base}/bunny/${videoId}`);
    if (video.status === 'ready') return video;
    if (video.status === 'failed') throw new Error('Encoding failed');
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error('Encoding timed out');
}

// Bunny's create-video -> TUS upload -> encode pipeline: onProgress fires
// during upload (0-100), onProcessing once it completes, then the promise
// settles when encoding does.
export async function uploadVideoFile(file: File, { libraryId, onProgress, onProcessing, scope = 'admin' }: UploadCallbacks): Promise<UploadedVideo> {
  const base = scope === 'educator' ? '/educator/videos' : '/videos';
  const credentials = await http.post<UploadCredentials>(`${base}/uploads`, scope === 'educator' ? { fileName: file.name } : { fileName: file.name, libraryId });
  await tusUpload(file, credentials, onProgress);
  onProcessing();
  const encoded = await waitForEncoding(credentials.videoId, base);
  return { videoId: credentials.videoId, fileName: file.name, durationSeconds: encoded.durationSeconds, fileSizeBytes: encoded.fileSizeBytes || file.size };
}

// ---- Analytics -----------------------------------------------------------

export interface VideoAnalytics {
  views: number;
  watchMinutes: number;
  avgCompletionPercent: number;
  dailyViews: number[];
}

/** Last 7 days, by Bunny video id. */
export const getVideoAnalytics = (videoId: string) => http.get<VideoAnalytics>(`/videos/bunny/${videoId}/analytics`);
