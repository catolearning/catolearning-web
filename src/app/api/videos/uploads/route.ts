import { z } from 'zod';
import { createBunnyVideo, tusUploadCredentials } from '@/server/bunny';
import { parseBody, route } from '@/server/guard';

// Creates the video in Bunny and hands the browser short-lived credentials
// to upload the file straight to Bunny over TUS — the file never passes
// through this server, and the API key never reaches the browser.
export const POST = route(
  async (req) => {
    const { fileName } = await parseBody(req, z.object({ fileName: z.string().min(1) }));
    const video = await createBunnyVideo(fileName);
    return tusUploadCredentials(video.guid);
  },
  { roles: ['instructor', 'admin'] }
);
