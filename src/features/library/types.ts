// Video library types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { ISODate, Id } from '@/shared/types';
import type { LibraryFile } from '@/features/files';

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

/** An educator's upload waits as 'pending' until an admin approves it ('rejected' comes with a note); admins' are 'approved'. */
export type Approval = 'approved' | 'pending' | 'rejected';

export interface Video extends VideoMeta {
  _id: Id;
  fileSizeBytes: number;
  createdAt: ISODate;
  /** The educator who uploaded it from their panel (null: an admin, or Bunny). */
  uploadedById: Id | null;
  approval: Approval;
  approvalNote: string;
}

/** What an admin can change on a video. Captions have their own calls (they carry a file). */
export type VideoPatch = Partial<Pick<Video, 'fileName' | 'chapters' | 'thumbnailFrame'>>;

export interface Library {
  _id: Id;
  name: string;
  /** Ordered. */
  videoIds: Id[];
  createdAt: ISODate;
  /** Made by an educator from their panel (null: an admin, or Bunny). */
  createdByEducatorId?: Id | null;
}

/** Educators' uploads waiting for an admin's approval. */
export interface PendingUploads {
  videos: (Video & { uploadedBy: { _id: Id; name: string } | null; collection: { _id: Id; name: string } | null })[];
  files: (LibraryFile & { uploadedBy: { _id: Id; name: string } | null })[];
}
