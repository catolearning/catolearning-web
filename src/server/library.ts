import 'server-only';
import { ApiError } from '@/api/errors';
import { deleteBunnyVideo } from './bunny';
import { prisma } from './db';
import { assertOwner, type Caller } from './guard';

export async function ownedLibrary(id: string, caller: Caller | null) {
  const library = await prisma.library.findUnique({ where: { id } });
  if (!library) throw new ApiError(404, 'library not found');
  assertOwner(caller, library.educatorId);
  return library;
}

export async function ownedVideoByGuid(guid: string, caller: Caller | null) {
  const video = await prisma.video.findUnique({ where: { videoId: guid } });
  if (!video) throw new ApiError(404, 'video not found');
  assertOwner(caller, video.educatorId);
  return video;
}

// Removes the rows, then the files in Bunny. A failed Bunny delete only
// leaves an orphaned file behind, so it doesn't fail the request.
export async function deleteVideos(ids: string[]) {
  const videos = await prisma.video.findMany({ where: { id: { in: ids } }, select: { videoId: true } });
  await prisma.video.deleteMany({ where: { id: { in: ids } } });
  await Promise.allSettled(videos.map((v) => deleteBunnyVideo(v.videoId)));
}
