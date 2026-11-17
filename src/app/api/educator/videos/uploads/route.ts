import { z } from 'zod';
import { createBunnyVideo, tusUploadCredentials } from '@/server/bunny';
import { educatorVideoLibrary } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';

// Like the admin upload: the video is created on Bunny inside the educator's own collection (made on
// their first upload), and the browser gets short-lived credentials to upload straight to Bunny.
export const POST = route(
  async (req, { caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const { fileName } = await parseBody(req, z.object({ fileName: z.string().trim().min(1).max(200) }));
    const library = await educatorVideoLibrary(educatorId, true);
    const video = await createBunnyVideo(fileName, library!.collectionId!);
    return tusUploadCredentials(video.guid);
  },
  { roles: ['educator'] }
);
