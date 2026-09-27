// Bunny Stream URL and thumbnail helpers — pure and safe for the browser.
// Anything needing Bunny credentials (uploads, token signing, analytics)
// lives behind src/services/videos.ts instead.
import type { Video, VideoMeta } from '@/features/library/types';

export const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || 'demo-library';

export const bunnyEmbedUrl = (videoId: string) => `https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${videoId}`;

// No real video to extract frames from in a mocked upload, so these are
// visually-distinct placeholder swatches rather than actual thumbnail frames.
export const MOCK_THUMBNAIL_FRAMES = [
  'linear-gradient(135deg,#1d4ed8,#1e3a8a)',
  'linear-gradient(135deg,#059669,#064e3b)',
  'linear-gradient(135deg,#b91c1c,#7f1d1d)',
  'linear-gradient(135deg,#7c3aed,#4c1d95)',
  'linear-gradient(135deg,#d97706,#78350f)',
];

// Background for a video's (or lesson videoMeta's) chosen thumbnail frame;
// falls back to the first frame when none is set.
export const thumbnailFor = (video: Pick<VideoMeta, 'thumbnailFrame'> | null | undefined) =>
  MOCK_THUMBNAIL_FRAMES[(video?.thumbnailFrame ?? 0) % MOCK_THUMBNAIL_FRAMES.length];

// A pool video's own record carries fields (_id, educatorId, createdAt) a
// lesson's bunnyVideo shouldn't — this snapshots just the playback-relevant
// ones.
export const snapshotVideo = (v: Video): VideoMeta => {
  const { fileName, videoId, durationSeconds, status, thumbnailFrame, signedPlayback, chapters, captions } = v;
  return { fileName, videoId, durationSeconds, status, thumbnailFrame, signedPlayback, chapters, captions };
};
