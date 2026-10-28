import { syncWithBunny } from '@/server/bunny-sync';
import { idList, prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { toVideo } from '@/server/serializers';

export const GET = route(
  async (req) => {
    await syncWithBunny();
    const libraryId = searchParams(req).get('libraryId');
    const library = libraryId ? await prisma.library.findUnique({ where: { id: libraryId }, select: { videoIds: true } }) : null;
    const rows = await prisma.video.findMany({
      where: libraryId ? { id: { in: idList(library?.videoIds ?? []) } } : {},
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toVideo);
  },
  { roles: ['admin'] }
);
