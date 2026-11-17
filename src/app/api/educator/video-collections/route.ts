import { z } from 'zod';
import { createVideoCollection } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';

// A new video collection in the Video Library, made by an educator whose Create collections switch is on.
export const POST = route(
  async (req, { caller }) => {
    const { name } = await parseBody(req, z.object({ name: z.string().trim().min(1, 'Give the collection a name').max(80) }));
    const library = await createVideoCollection(educatorIdFor(caller, req), name);
    return { _id: library.id, name: library.name };
  },
  { roles: ['educator'] }
);
