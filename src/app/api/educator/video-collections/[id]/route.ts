import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { binVideoCollection } from '@/server/bin';
import { renameBunnyCollection } from '@/server/bunny';
import { idList, prisma } from '@/server/db';
import { videoCollectionFor } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';

type Params = { id: string };

// Renaming and deleting are only for collections the educator made (never an admin's they were given).
async function ownCollection(req: Request, caller: Parameters<typeof educatorIdFor>[0], id: string) {
  const { library, access } = await videoCollectionFor(educatorIdFor(caller, req), id);
  if (!access.createdByMe) throw new ApiError(403, 'Only the educator who made this collection can change it');
  return library;
}

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const library = await ownCollection(req, caller, params.id);
    const { name } = await parseBody(req, z.object({ name: z.string().trim().min(1, 'Give the collection a name').max(80) }));
    if (name !== library.name && library.collectionId) await renameBunnyCollection(library.collectionId, name);
    await prisma.library.update({ where: { id: library.id }, data: { name } });
    return { _id: library.id, name };
  },
  { roles: ['educator'] }
);

// Only an empty one: its videos would go with it.
export const DELETE = route<Params>(
  async (req, { params, caller }) => {
    const library = await ownCollection(req, caller, params.id);
    if (idList(library.videoIds).length) throw new ApiError(409, 'Delete or move the videos in this collection first');
    return binVideoCollection(library.id, caller);
  },
  { roles: ['educator'] }
);
