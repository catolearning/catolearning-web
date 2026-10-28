// Bunny Stream URL and thumbnail helpers — pure and safe for the browser.
// Anything needing Bunny credentials (uploads, token signing, analytics)
// lives in src/server/bunny.ts instead.
import type { CSSProperties } from 'react';
import type { Video, VideoMeta } from '@/features/library/types';

export const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || 'demo-library';

// Bunny's library-level API key can't read the library's name, so it's set here.
export const BUNNY_LIBRARY_NAME = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_NAME || 'Bunny Stream library';

export const bunnyEmbedUrl = (videoId: string) => `https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${videoId}`;

// The library's CDN host (Stream > library > API, "CDN Hostname"), where
// Bunny serves thumbnails.
const CDN_HOSTNAME = process.env.NEXT_PUBLIC_BUNNY_CDN_HOSTNAME;

/** Bunny generates five frames per video; thumbnailFrame 1–5 picks one, 0 keeps Bunny's default. */
export const THUMBNAIL_FRAMES = [1, 2, 3, 4, 5];

export const thumbnailUrl = (videoId: string, frame = 0) =>
  CDN_HOSTNAME ? `https://${CDN_HOSTNAME}/${videoId}/${frame ? `thumbnail_${frame}.jpg` : 'thumbnail.jpg'}` : null;

// Shown under the image, so a missing thumbnail (no CDN host set, or a
// video still encoding) shows a plain frame instead of a broken image.
const PLACEHOLDER = 'linear-gradient(135deg,#1d4ed8,#1e3a8a)';

/** Background style showing a video's (or lesson videoMeta's) chosen thumbnail. */
export const thumbnailStyle = (video: Pick<VideoMeta, 'videoId' | 'thumbnailFrame'> | null | undefined): CSSProperties => {
  const url = video?.videoId ? thumbnailUrl(video.videoId, video.thumbnailFrame) : null;
  return { backgroundImage: url ? `url("${url}"), ${PLACEHOLDER}` : PLACEHOLDER, backgroundSize: 'cover', backgroundPosition: 'center' };
};

// A pool video's own record carries fields (_id, createdAt) a
// lesson's bunnyVideo shouldn't — this snapshots just the playback-relevant
// ones.
export const snapshotVideo = (v: Video): VideoMeta => {
  const { fileName, videoId, durationSeconds, status, thumbnailFrame, chapters, captions } = v;
  return { fileName, videoId, durationSeconds, status, thumbnailFrame, chapters, captions };
};
