import { prisma } from '@/server/db';
import { assertFilesUnused } from '@/server/fileLibrary';
import { parseBody, route } from '@/server/guard';
import { fileCollectionInput } from '@/server/schemas';
import { toFileCollection } from '@/server/serializers';
import { binFileCollection } from '@/server/bin';

type Params = { id: string };

export const GET = route<Params>(
  async (_req, { params }) => {
    const row = await prisma.fileCollection.findUniqueOrThrow({ where: { id: params.id } });
    const stats = await prisma.libraryFile.aggregate({ where: { collectionId: row.id }, _count: true, _sum: { sizeBytes: true } });
    return toFileCollection(row, { count: stats._count, bytes: stats._sum.sizeBytes ?? 0 });
  },
  { roles: ['admin'] }
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { name } = await parseBody(req, fileCollectionInput);
    return toFileCollection(await prisma.fileCollection.update({ where: { id: params.id }, data: { name } }));
  },
  { roles: ['admin'] }
);

// Like a video collection, its files go with it (to the Bin, together). Refused
// while a lesson shows one of them, so nothing a student sees disappears.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    const files = await prisma.libraryFile.findMany({ where: { collectionId: params.id }, select: { id: true } });
    await assertFilesUnused(files.map((f) => f.id));
    return binFileCollection(params.id, caller);
  },
  { roles: ['admin'] }
);
