import { ApiError } from '@/api/errors';
import { idList, prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { assertVideosUnused, deleteVideos, findLibrary } from '@/server/library';
import { libraryPatch } from '@/server/schemas';
import { toLibrary } from '@/server/serializers';

type Params = { id: string };
const options = { roles: ['admin' as const] };

export const GET = route<Params>(async (_req, { params }) => {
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
  return toLibrary(await prisma.library.update({ where: { id: params.id }, data: patch }));
}, options);

// A video only ever belongs to the library it was uploaded into, so its
// videos go too — refused while a course lesson still plays one of them.
export const DELETE = route<Params>(async (_req, { params }) => {
  const library = await findLibrary(params.id);
  await assertVideosUnused(idList(library.videoIds));
  await deleteVideos(idList(library.videoIds));
  await prisma.library.delete({ where: { id: params.id } });
}, options);
