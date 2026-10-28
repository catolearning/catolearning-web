import { ApiError } from '@/api/errors';
import { idList, prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { setBunnyChapters, setBunnyThumbnail, updateBunnyVideo } from '@/server/bunny';
import { assertVideosUnused, deleteVideos, refreshLessonsUsing, toBunnyChapters } from '@/server/library';
import { videoPatch } from '@/server/schemas';
import { toVideo } from '@/server/serializers';

type Params = { id: string };
const options = { roles: ['admin' as const] };

// The title, chapters and thumbnail live on the Bunny video, so they're sent there
// first; the row only changes once Bunny accepted them.
export const PATCH = route<Params>(async (req, { params }) => {
  const patch = await parseBody(req, videoPatch);
  const video = await prisma.video.findUnique({ where: { id: params.id } });
  if (!video) throw new ApiError(404, 'video not found');
  if (patch.fileName && patch.fileName !== video.fileName) await updateBunnyVideo(video.videoId, { title: patch.fileName });
  if (patch.chapters && JSON.stringify(patch.chapters) !== JSON.stringify(video.chapters)) {
    await setBunnyChapters(video.videoId, toBunnyChapters(patch.chapters, video.durationSeconds));
  }
  if (patch.thumbnailFrame && patch.thumbnailFrame !== video.thumbnailFrame) await setBunnyThumbnail(video.videoId, patch.thumbnailFrame);
  const row = await prisma.video.update({ where: { id: params.id }, data: patch });
  await refreshLessonsUsing(row);
  return toVideo(row);
}, options);

export const DELETE = route<Params>(async (_req, { params }) => {
  if (!(await prisma.video.findUnique({ where: { id: params.id } }))) throw new ApiError(404, 'video not found');
  await assertVideosUnused([params.id]);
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
