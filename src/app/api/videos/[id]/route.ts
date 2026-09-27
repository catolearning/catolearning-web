import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { assertOwner, parseBody, route, type Caller } from '@/server/guard';
import { deleteVideos } from '@/server/library';
import { videoPatch } from '@/server/schemas';
import { toVideo } from '@/server/serializers';

type Params = { id: string };
const options = { roles: ['instructor' as const, 'admin' as const] };

async function ownedVideo(id: string, caller: Caller | null) {
  const video = await prisma.video.findUnique({ where: { id } });
  if (!video) throw new ApiError(404, 'video not found');
  assertOwner(caller, video.educatorId);
  return video;
}

export const PATCH = route<Params>(async (req, { params, caller }) => {
  await ownedVideo(params.id, caller);
  const patch = await parseBody(req, videoPatch);
  return toVideo(await prisma.video.update({ where: { id: params.id }, data: patch }));
}, options);

export const DELETE = route<Params>(async (_req, { params, caller }) => {
  await ownedVideo(params.id, caller);
  await prisma.$transaction(async (tx) => {
    const libraries = await tx.library.findMany({ where: { videoIds: { has: params.id } } });
    for (const library of libraries) {
      await tx.library.update({ where: { id: library.id }, data: { videoIds: library.videoIds.filter((id) => id !== params.id) } });
    }
  });
  await deleteVideos([params.id]);
}, options);
