import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { deleteVideos } from '@/server/library';
import { videoPatch } from '@/server/schemas';
import { toVideo } from '@/server/serializers';

type Params = { id: string };
const options = { roles: ['admin' as const] };

export const PATCH = route<Params>(async (req, { params }) => {
  const patch = await parseBody(req, videoPatch);
  return toVideo(await prisma.video.update({ where: { id: params.id }, data: patch }));
}, options);

export const DELETE = route<Params>(async (_req, { params }) => {
  if (!(await prisma.video.findUnique({ where: { id: params.id } }))) throw new ApiError(404, 'video not found');
  await prisma.$transaction(async (tx) => {
    const libraries = await tx.library.findMany({ where: { videoIds: { has: params.id } } });
    for (const library of libraries) {
      await tx.library.update({ where: { id: library.id }, data: { videoIds: library.videoIds.filter((id) => id !== params.id) } });
    }
  });
  await deleteVideos([params.id]);
}, options);
