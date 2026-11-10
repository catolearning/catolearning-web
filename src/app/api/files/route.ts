import { prisma } from '@/server/db';
import { fileUsage } from '@/server/fileLibrary';
import { route, searchParams } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

// Library files, newest first: one collection's (?collectionId=) or all of them (the lesson picker).
export const GET = route(
  async (req) => {
    const collectionId = searchParams(req).get('collectionId') ?? undefined;
    const [rows, usage] = await Promise.all([
      prisma.libraryFile.findMany({ where: collectionId ? { collectionId } : {}, include: libraryFileInclude, orderBy: { createdAt: 'desc' } }),
      fileUsage(),
    ]);
    return rows.map((row) => toLibraryFile(row, usage));
  },
  { roles: ['admin'] }
);
