import { ApiError } from '@/api/errors';
import { idList, prisma } from '@/server/db';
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
    // videoIds is JSON, so the libraries holding this video are found in code.
    for (const library of await tx.library.findMany({ select: { id: true, videoIds: true } })) {
      const ids = idList(library.videoIds);
      if (!ids.includes(params.id)) continue;
      await tx.library.update({ where: { id: library.id }, data: { videoIds: ids.filter((id) => id !== params.id) } });
    }
  });
  await deleteVideos([params.id]);
}, options);
