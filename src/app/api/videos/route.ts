import { prisma } from '@/server/db';
import { route, scopedEducatorId, searchParams } from '@/server/guard';
import { toVideo } from '@/server/serializers';

export const GET = route(
  async (req, { caller }) => {
    const params = searchParams(req);
    const educatorId = scopedEducatorId(caller!, params.get('educatorId'));
    const libraryId = params.get('libraryId');
    const library = libraryId ? await prisma.library.findUnique({ where: { id: libraryId }, select: { videoIds: true } }) : null;
    const rows = await prisma.video.findMany({
      where: { ...(educatorId ? { educatorId } : {}), ...(libraryId ? { id: { in: library?.videoIds ?? [] } } : {}) },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toVideo);
  },
  { roles: ['instructor', 'admin'] }
);
