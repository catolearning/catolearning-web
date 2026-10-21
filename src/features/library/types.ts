// Video library types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { ISODate, Id } from '@/shared/types';

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export interface ChapterMarker {
  time: string;
  label: string;
}

export interface CaptionTrack {
  language: string;
  label: string;
}

// The playback-relevant part of a Video, snapshotted onto a lesson when an
// educator picks it from the library.
export interface VideoMeta {
  fileName: string;
  videoId: string;
  durationSeconds: number;
  status: VideoStatus;
  thumbnailFrame: number;
  chapters: ChapterMarker[];
  captions: CaptionTrack[];
}

export interface Video extends VideoMeta {
  _id: Id;
  fileSizeBytes: number;
  createdAt: ISODate;
}

/** What an admin can change on a video. Captions have their own calls (they carry a file). */
export type VideoPatch = Partial<Pick<Video, 'fileName' | 'chapters' | 'thumbnailFrame'>>;

export interface Library {
  _id: Id;
  name: string;
  /** Ordered. */
  videoIds: Id[];
  createdAt: ISODate;
}
