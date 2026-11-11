import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { setBunnyChapters, setBunnyThumbnail, updateBunnyVideo } from '@/server/bunny';
import { assertVideosUnused, refreshLessonsUsing, toBunnyChapters } from '@/server/library';
import { videoPatch } from '@/server/schemas';
import { toVideo } from '@/server/serializers';
import { binVideo } from '@/server/bin';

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

// To the Bin: the file stays on Bunny until the entry is purged, and the
// library sync skips it meanwhile.
export const DELETE = route<Params>(async (_req, { params, caller }) => {
  if (!(await prisma.video.findUnique({ where: { id: params.id } }))) throw new ApiError(404, 'video not found');
  await assertVideosUnused([params.id]);
  return binVideo(params.id, caller);
}, options);
