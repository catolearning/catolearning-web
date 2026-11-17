import { z } from 'zod';
import { parseBody, route } from '@/server/guard';
import { findLibrary, registerUploadedVideo } from '@/server/library';
import { toVideo } from '@/server/serializers';

// Registers a finished Bunny upload as a pool video and appends it to the library (registerUploadedVideo).
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const library = await findLibrary(params.id);
    const { videoId, fileName } = await parseBody(req, z.object({ videoId: z.string(), fileName: z.string() }));
    return toVideo(await registerUploadedVideo(library.id, videoId, fileName));
  },
  { roles: ['admin'] }
);
