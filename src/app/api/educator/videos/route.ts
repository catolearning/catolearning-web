import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { idList, prisma } from '@/server/db';
import { ownUploadByGuid } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';
import { registerUploadedVideo } from '@/server/library';
import { toVideo } from '@/server/serializers';

// Marks one of the educator's uploads finished once Bunny has encoded it (length and size from Bunny).
// Its approval was set when the upload started and stays as it is.
export const POST = route(
  async (req, { caller }) => {
    const { videoId, fileName } = await parseBody(req, z.object({ videoId: z.string().min(1), fileName: z.string().trim().min(1).max(200) }));
    const row = await ownUploadByGuid(educatorIdFor(caller, req), videoId);
    const library = (await prisma.library.findMany({ select: { id: true, videoIds: true } })).find((l) => idList(l.videoIds).includes(row.id));
    if (!library) throw new ApiError(404, 'Video not found');
    return toVideo(await registerUploadedVideo(library.id, videoId, fileName));
  },
  { roles: ['educator'] }
);
