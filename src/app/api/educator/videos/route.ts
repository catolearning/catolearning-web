import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { getBunnyVideo } from '@/server/bunny';
import { educatorVideoLibrary } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';
import { registerUploadedVideo } from '@/server/library';
import { toVideo } from '@/server/serializers';

// Registers a finished upload in the educator's collection. Only a Bunny video inside their own
// collection can be registered, so no one else's video can be claimed.
export const POST = route(
  async (req, { caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const { videoId, fileName } = await parseBody(req, z.object({ videoId: z.string().min(1), fileName: z.string().trim().min(1).max(200) }));
    const library = await educatorVideoLibrary(educatorId);
    const bunny = await getBunnyVideo(videoId).catch(() => null);
    if (!library || !bunny || bunny.collectionId !== library.collectionId) throw new ApiError(404, 'Video not found');
    return toVideo(await registerUploadedVideo(library.id, videoId, fileName));
  },
  { roles: ['educator'] }
);
