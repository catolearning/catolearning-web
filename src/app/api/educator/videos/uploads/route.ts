import { z } from 'zod';
import { tusUploadCredentials } from '@/server/bunny';
import { startVideoUpload } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';

// Like the admin upload, into a collection the educator may upload to: the video is created on Bunny
// (and recorded as theirs, pending approval unless that's off for them), and the browser gets
// short-lived credentials to upload straight to Bunny.
export const POST = route(
  async (req, { caller }) => {
    const { fileName, libraryId } = await parseBody(req, z.object({ fileName: z.string().trim().min(1).max(200), libraryId: z.string().min(1) }));
    return tusUploadCredentials(await startVideoUpload(educatorIdFor(caller, req), libraryId, fileName));
  },
  { roles: ['educator'] }
);
