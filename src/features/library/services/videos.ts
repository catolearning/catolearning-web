import type { Video, VideoMeta, VideoPatch } from '@/features/library/types';
import { db, mockRequest } from '@/api/mock/db';
import { bunnyEmbedUrl } from '@/features/library/lib/bunny';

// Bunny Stream + video pool. Backend: GET /videos?educatorId=&libraryId=,
// POST /libraries/:id/videos, PATCH /videos/:id, DELETE /videos/:id,
// POST /videos/uploads (returns a TUS upload URL; Bunny's webhook reports
// encoding status), GET /videos/:id/analytics, POST /videos/:id/signed-url.
//
// Everything below is simulated client-side. A Bunny Stream API key and the
// token-signing security key must never ship to the browser — both belong
// in those server routes.

export interface VideoFilters {
  educatorId?: string;
  /** Only the videos in this library (unordered — order lives on the library). */
  libraryId?: string;
}

export const listVideos = (filters: VideoFilters = {}) =>
  mockRequest(() => {
    const inLibrary = filters.libraryId ? new Set(db.find('libraries', filters.libraryId)?.videoIds) : null;
    return db
      .all('videos')
      .filter((v) => !filters.educatorId || v.educatorId === filters.educatorId)
      .filter((v) => !inLibrary || inLibrary.has(v._id));
  });

export interface UploadedVideo {
  videoId: string;
  fileName: string;
  durationSeconds: number;
  fileSizeBytes: number;
}

const DEFAULT_VIDEO_SETTINGS: Omit<VideoMeta, keyof UploadedVideo> = {
  status: 'ready',
  thumbnailFrame: 0,
  signedPlayback: { enabled: false, expiresInMinutes: 60 },
  chapters: [],
  captions: [],
};

// Registers a finished upload as a pool video and appends it to the library.
export const addVideoToLibrary = (libraryId: string, upload: UploadedVideo) =>
  mockRequest(() => {
    const library = db.get('libraries', libraryId);
    const video = db.insert('videos', {
      ...upload,
      ...DEFAULT_VIDEO_SETTINGS,
      educatorId: library.educatorId,
      createdAt: new Date().toISOString(),
    });
    db.update('libraries', libraryId, { videoIds: [...library.videoIds, video._id] });
    return video;
  });

export const updateVideo = (id: string, patch: VideoPatch) => mockRequest((): Video => db.update('videos', id, patch));

export const deleteVideo = (id: string) =>
  mockRequest(() => {
    db.remove('videos', id);
    db.all('libraries')
      .filter((l) => l.videoIds.includes(id))
      .forEach((l) => db.update('libraries', l._id, { videoIds: l.videoIds.filter((vid) => vid !== id) }));
  });

// ---- Upload pipeline -----------------------------------------------------

const genBunnyVideoId = () =>
  [8, 4, 4, 4, 12].map((len) => Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('')).join('-');

export interface UploadCallbacks {
  onProgress: (percent: number) => void;
  onProcessing: () => void;
}

// Mimics Bunny's create-video -> TUS upload -> encode -> ready/failed
// pipeline: onProgress fires during upload (0-100), onProcessing once the
// upload completes, then the promise settles when encoding does — the same
// stages a real integration learns about via a webhook instead of a timer.
export function uploadVideoFile(file: File, { onProgress, onProcessing }: UploadCallbacks): Promise<UploadedVideo> {
  return new Promise((resolve, reject) => {
    let pct = 0;
    const uploadTimer = setInterval(() => {
      pct = Math.min(100, pct + 10 + Math.random() * 15);
      onProgress(Math.round(pct));
      if (pct < 100) return;
      clearInterval(uploadTimer);
      onProcessing();
      setTimeout(() => {
        if (Math.random() < 0.05) {
          reject(new Error('Encoding failed'));
          return;
        }
        resolve({
          videoId: genBunnyVideoId(),
          fileName: file.name,
          durationSeconds: 60 + Math.floor(Math.random() * 1200),
          fileSizeBytes: file.size,
        });
      }, 900);
    }, 200);
  });
}

// ---- Analytics -----------------------------------------------------------

export interface VideoAnalytics {
  views: number;
  watchMinutes: number;
  avgCompletionPercent: number;
  dailyViews: number[];
}

// Simple string hash -> seeded PRNG so re-opening the same video's analytics
// shows stable numbers instead of re-rolling every time.
function seedFromString(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const getVideoAnalytics = (videoId: string) =>
  mockRequest((): VideoAnalytics => {
    const rand = mulberry32(seedFromString(videoId));
    const views = Math.round(50 + rand() * 1950);
    const avgCompletionPercent = Math.round(30 + rand() * 65);
    const watchMinutes = Math.round(views * (2 + rand() * 10) * (avgCompletionPercent / 100));
    const dailyViews = Array.from({ length: 7 }, () => Math.round(views / 7 + (rand() - 0.5) * (views / 7)));
    return { views, watchMinutes, avgCompletionPercent, dailyViews };
  });

// ---- Signed playback -----------------------------------------------------

// Placeholder only: the real key lives in a server env var.
const DEMO_TOKEN_SECURITY_KEY = 'demo-security-key';

// Same shape as Bunny's token-authentication scheme:
// token = hex(sha256(securityKey + videoId + expiresUnixSeconds)).
export async function getSignedEmbedUrl(videoId: string, expiresInMinutes: number): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + expiresInMinutes * 60;
  const data = new TextEncoder().encode(`${DEMO_TOKEN_SECURITY_KEY}${videoId}${expires}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const token = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${bunnyEmbedUrl(videoId)}?token=${token}&expires=${expires}`;
}
