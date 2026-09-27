import type { VideoStatus } from '@/features/library/types';
import { BUNNY_STATUS, getBunnyVideo } from '@/server/bunny';
import { route } from '@/server/guard';

// Encoding status of an upload, polled by the uploader until ready/failed.
export const GET = route<{ guid: string }>(
  async (_req, { params }) => {
    const video = await getBunnyVideo(params.guid);
    const status: VideoStatus =
      video.status === BUNNY_STATUS.finished || video.status === BUNNY_STATUS.resolutionFinished
        ? 'ready'
        : video.status === BUNNY_STATUS.failed || video.status === BUNNY_STATUS.uploadFailed
          ? 'failed'
          : 'processing';
    return { status, durationSeconds: Math.round(video.length), fileSizeBytes: video.storageSize };
  },
  { roles: ['instructor', 'admin'] }
);
