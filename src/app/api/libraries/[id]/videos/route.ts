import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { BUNNY_STATUS, getBunnyVideo } from '@/server/bunny';
import { idList, prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { findLibrary } from '@/server/library';
import { toVideo } from '@/server/serializers';

// Registers a finished Bunny upload as a pool video and appends it to the
// library. Duration and size come from Bunny, not the client. A Bunny sync
// may have already added the row while it encoded, so this upserts.
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const library = await findLibrary(params.id);
    const { videoId, fileName } = await parseBody(req, z.object({ videoId: z.string(), fileName: z.string() }));
    const bunny = await getBunnyVideo(videoId);
    const ready = bunny.status === BUNNY_STATUS.finished || bunny.status === BUNNY_STATUS.resolutionFinished;
    if (!ready) throw new ApiError(409, 'Video is not ready yet');

    const video = await prisma.$transaction(async (tx) => {
      const data = { fileName, durationSeconds: Math.round(bunny.length), fileSizeBytes: bunny.storageSize, status: 'ready' as const };
      const row = await tx.video.upsert({ where: { videoId }, create: { ...data, videoId }, update: data });
      // Re-read inside the transaction so a concurrent upload isn't dropped.
      const { videoIds } = await tx.library.findUniqueOrThrow({ where: { id: library.id }, select: { videoIds: true } });
      const ids = idList(videoIds);
      if (!ids.includes(row.id)) await tx.library.update({ where: { id: library.id }, data: { videoIds: [...ids, row.id] } });
      return row;
    });
    return toVideo(video);
  },
  { roles: ['admin'] }
);
