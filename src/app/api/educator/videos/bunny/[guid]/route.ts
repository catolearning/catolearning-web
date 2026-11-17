import { getBunnyVideo, toVideoStatus } from '@/server/bunny';
import { ownUploadByGuid } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';

// Encoding status of one of the educator's own uploads, polled by the uploader.
export const GET = route<{ guid: string }>(
  async (req, { params, caller }) => {
    await ownUploadByGuid(educatorIdFor(caller, req), params.guid);
    const video = await getBunnyVideo(params.guid);
    const status = toVideoStatus(video.status);
    return { status: status === 'uploading' ? 'processing' : status, durationSeconds: Math.round(video.length), fileSizeBytes: video.storageSize };
  },
  { roles: ['educator'] }
);
