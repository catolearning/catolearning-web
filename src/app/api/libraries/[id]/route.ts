import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { isOwner, parseBody, route } from '@/server/guard';
import { deleteVideos, ownedLibrary } from '@/server/library';
import { libraryPatch } from '@/server/schemas';
import { toLibrary } from '@/server/serializers';

type Params = { id: string };
const options = { roles: ['instructor' as const, 'admin' as const] };

export const GET = route<Params>(async (_req, { params, caller }) => {
  const row = await prisma.library.findUnique({ where: { id: params.id } });
  return row && isOwner(caller, row.educatorId) ? toLibrary(row) : null;
}, options);

/** Rename, or reorder by sending the full videoIds list. */
export const PATCH = route<Params>(async (req, { params, caller }) => {
  const library = await ownedLibrary(params.id, caller);
  const patch = await parseBody(req, libraryPatch);
  if (patch.videoIds) {
    const current = new Set(library.videoIds);
    if (patch.videoIds.length !== current.size || !patch.videoIds.every((id) => current.has(id))) {
      throw new ApiError(400, 'videoIds must be a reordering of the library');
    }
  }
  return toLibrary(await prisma.library.update({ where: { id: params.id }, data: patch }));
}, options);

// A video only ever belongs to the library it was uploaded into, so its
// videos go too. Lessons that already picked one keep their own snapshot.
export const DELETE = route<Params>(async (_req, { params, caller }) => {
  const library = await ownedLibrary(params.id, caller);
  await deleteVideos(library.videoIds);
  await prisma.library.delete({ where: { id: params.id } });
}, options);
