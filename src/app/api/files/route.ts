import { prisma } from '@/server/db';
import { fileUsage } from '@/server/fileLibrary';
import { route, searchParams } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

// Library files in collection order: one collection's (?collectionId=) or all of them (the pool and lesson picker).
export const GET = route(
  async (req) => {
    const collectionId = searchParams(req).get('collectionId') ?? undefined;
    const [rows, usage] = await Promise.all([
      prisma.libraryFile.findMany({ where: collectionId ? { collectionId } : {}, include: libraryFileInclude, orderBy: [{ collectionId: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }] }),
      fileUsage(),
    ]);
    return rows.map((row) => toLibraryFile(row, usage));
  },
  { roles: ['admin'] }
);
