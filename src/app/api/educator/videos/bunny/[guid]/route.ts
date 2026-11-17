import { ApiError } from '@/api/errors';
import { getBunnyVideo, toVideoStatus } from '@/server/bunny';
import { educatorVideoLibrary } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';

// Encoding status of one of the educator's uploads, polled by the uploader (only videos in their collection).
export const GET = route<{ guid: string }>(
  async (req, { params, caller }) => {
    const library = await educatorVideoLibrary(educatorIdFor(caller, req));
    const video = await getBunnyVideo(params.guid).catch(() => null);
    if (!video || !library?.collectionId || video.collectionId !== library.collectionId) throw new ApiError(404, 'Video not found');
    const status = toVideoStatus(video.status);
    return { status: status === 'uploading' ? 'processing' : status, durationSeconds: Math.round(video.length), fileSizeBytes: video.storageSize };
  },
  { roles: ['educator'] }
);
