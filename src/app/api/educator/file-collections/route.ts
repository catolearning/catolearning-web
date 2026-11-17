import { z } from 'zod';
import { createFileCollection } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';

// A new PDF collection in the File Library, made by an educator whose Create collections switch is on.
export const POST = route(
  async (req, { caller }) => {
    const { name } = await parseBody(req, z.object({ name: z.string().trim().min(1, 'Give the collection a name').max(80) }));
    const collection = await createFileCollection(educatorIdFor(caller, req), name);
    return { _id: collection.id, name: collection.name };
  },
  { roles: ['educator'] }
);
