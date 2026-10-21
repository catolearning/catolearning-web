import { ApiError } from '@/api/errors';
import { deleteBunnyCaption } from '@/server/bunny';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { refreshLessonsUsing } from '@/server/library';
import { toVideo } from '@/server/serializers';

// Same shape as CaptionTrack; a type alias so Prisma accepts it as JSON.
type Track = { language: string; label: string };

export const DELETE = route<{ id: string; language: string }>(
  async (_req, { params }) => {
    const video = await prisma.video.findUnique({ where: { id: params.id } });
    if (!video) throw new ApiError(404, 'video not found');
    await deleteBunnyCaption(video.videoId, params.language);
    const captions = (video.captions as Track[]).filter((c) => c.language !== params.language);
    const row = await prisma.video.update({ where: { id: video.id }, data: { captions } });
    await refreshLessonsUsing(row);
    return toVideo(row);
  },
  { roles: ['admin'] }
);
