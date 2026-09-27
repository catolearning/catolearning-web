// Video library types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { ISODate, Id } from '@/shared/types';

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export interface SignedPlayback {
  enabled: boolean;
  expiresInMinutes: number;
}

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
  signedPlayback: SignedPlayback;
  chapters: ChapterMarker[];
  captions: CaptionTrack[];
}

export interface Video extends VideoMeta {
  _id: Id;
  educatorId: Id;
  fileSizeBytes: number;
  createdAt: ISODate;
}

export type VideoPatch = Partial<Omit<Video, '_id' | 'educatorId' | 'createdAt'>>;

export interface Library {
  _id: Id;
  educatorId: Id;
  name: string;
  /** Ordered. */
  videoIds: Id[];
  createdAt: ISODate;
}
