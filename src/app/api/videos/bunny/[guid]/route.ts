import { getBunnyVideo, toVideoStatus } from '@/server/bunny';
import { route } from '@/server/guard';

// Encoding status of an upload, polled by the uploader until ready/failed.
export const GET = route<{ guid: string }>(
  async (_req, { params }) => {
    const video = await getBunnyVideo(params.guid);
    // A just-created video counts as processing here: the TUS upload already finished.
    const status = toVideoStatus(video.status);
    return { status: status === 'uploading' ? 'processing' : status, durationSeconds: Math.round(video.length), fileSizeBytes: video.storageSize };
  },
  { roles: ['admin'] }
);
