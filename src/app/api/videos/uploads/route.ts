import { z } from 'zod';
import { createBunnyVideo, tusUploadCredentials } from '@/server/bunny';
import { BUNNY_UNCATEGORIZED } from '@/server/bunny-sync';
import { parseBody, route } from '@/server/guard';
import { findLibrary } from '@/server/library';

// Creates the video in Bunny (inside the library's collection) and hands the
// browser short-lived credentials to upload the file straight to Bunny over
// TUS — the file never passes through this server, and the API key never
// reaches the browser.
export const POST = route(
  async (req) => {
    const { fileName, libraryId } = await parseBody(req, z.object({ fileName: z.string().min(1), libraryId: z.string() }));
    const { collectionId } = await findLibrary(libraryId);
    const video = await createBunnyVideo(fileName, collectionId && collectionId !== BUNNY_UNCATEGORIZED ? collectionId : undefined);
    return tusUploadCredentials(video.guid);
  },
  { roles: ['admin'] }
);
