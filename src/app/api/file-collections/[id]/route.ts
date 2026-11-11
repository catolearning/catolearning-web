import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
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

// Only empty collections go: move or delete the files first, so nothing a lesson shows disappears with it.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    const files = await prisma.libraryFile.count({ where: { collectionId: params.id } });
    if (files) throw new ApiError(409, `Move or delete its ${files} file${files === 1 ? '' : 's'} first`);
    return binFileCollection(params.id, caller);
  },
  { roles: ['admin'] }
);
