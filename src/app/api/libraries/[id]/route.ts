import { ApiError } from '@/api/errors';
import { deleteBunnyCollection, renameBunnyCollection } from '@/server/bunny';
import { BUNNY_UNCATEGORIZED, syncWithBunny } from '@/server/bunny-sync';
import { idList, prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { assertVideosUnused, deleteVideos, findLibrary } from '@/server/library';
import { libraryPatch } from '@/server/schemas';
import { toLibrary } from '@/server/serializers';

type Params = { id: string };
const options = { roles: ['admin' as const] };

/** The Bunny collection behind a library, if it has one. */
const collectionOf = (library: { collectionId: string | null }) =>
  library.collectionId && library.collectionId !== BUNNY_UNCATEGORIZED ? library.collectionId : null;

export const GET = route<Params>(async (_req, { params }) => {
  await syncWithBunny();
  const row = await prisma.library.findUnique({ where: { id: params.id } });
  return row ? toLibrary(row) : null;
}, options);

/** Rename, or reorder by sending the full videoIds list. */
export const PATCH = route<Params>(async (req, { params }) => {
  const library = await findLibrary(params.id);
  const patch = await parseBody(req, libraryPatch);
  if (patch.videoIds) {
    const current = new Set(idList(library.videoIds));
    if (patch.videoIds.length !== current.size || !patch.videoIds.every((id) => current.has(id))) {
      throw new ApiError(400, 'videoIds must be a reordering of the library');
    }
  }
  const collectionId = collectionOf(library);
  if (patch.name && patch.name !== library.name && collectionId) await renameBunnyCollection(collectionId, patch.name);
  return toLibrary(await prisma.library.update({ where: { id: params.id }, data: patch }));
}, options);

// A video only ever belongs to one library (its Bunny collection), so its
// videos go too — refused while a course lesson still plays one of them.
export const DELETE = route<Params>(async (_req, { params }) => {
  const library = await findLibrary(params.id);
  await assertVideosUnused(idList(library.videoIds));
  await deleteVideos(idList(library.videoIds));
  const collectionId = collectionOf(library);
  if (collectionId) await deleteBunnyCollection(collectionId);
  await prisma.library.delete({ where: { id: params.id } });
}, options);
