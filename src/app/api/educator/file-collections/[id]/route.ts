import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { binFileCollection } from '@/server/bin';
import { prisma } from '@/server/db';
import { fileCollectionFor } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';

type Params = { id: string };

// Renaming and deleting are only for collections the educator made (never an admin's they were given).
async function ownCollection(req: Request, caller: Parameters<typeof educatorIdFor>[0], id: string) {
  const { collection, access } = await fileCollectionFor(educatorIdFor(caller, req), id);
  if (!access.createdByMe) throw new ApiError(403, 'Only the educator who made this collection can change it');
  return collection;
}

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const collection = await ownCollection(req, caller, params.id);
    const { name } = await parseBody(req, z.object({ name: z.string().trim().min(1, 'Give the collection a name').max(80) }));
    await prisma.fileCollection.update({ where: { id: collection.id }, data: { name } });
    return { _id: collection.id, name };
  },
  { roles: ['educator'] }
);

// Only an empty one: its PDFs would go with it.
export const DELETE = route<Params>(
  async (req, { params, caller }) => {
    const collection = await ownCollection(req, caller, params.id);
    if (await prisma.libraryFile.count({ where: { collectionId: collection.id } })) throw new ApiError(409, 'Delete the PDFs in this collection first');
    return binFileCollection(collection.id, caller);
  },
  { roles: ['educator'] }
);
