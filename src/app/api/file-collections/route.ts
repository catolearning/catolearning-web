import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { fileCollectionInput } from '@/server/schemas';
import { toFileCollection } from '@/server/serializers';

// The File Library's collections, with how many files each holds.
export const GET = route(
  async () => {
    const [rows, stats] = await Promise.all([
      prisma.fileCollection.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma.libraryFile.groupBy({ by: ['collectionId'], _count: true, _sum: { sizeBytes: true } }),
    ]);
    const byId = new Map(stats.map((s) => [s.collectionId, { count: s._count, bytes: s._sum.sizeBytes ?? 0 }]));
    return rows.map((row) => toFileCollection(row, byId.get(row.id)));
  },
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const { name } = await parseBody(req, fileCollectionInput);
    return toFileCollection(await prisma.fileCollection.create({ data: { name } }));
  },
  { roles: ['admin'] }
);
