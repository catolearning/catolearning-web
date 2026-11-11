import { prisma } from '@/server/db';
import { assertFileUnused, fileUsage, refreshLessonsUsingFile } from '@/server/fileLibrary';
import { parseBody, route } from '@/server/guard';
import { libraryFilePatch } from '@/server/schemas';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';
import { binFile } from '@/server/bin';

type Params = { id: string };

// Rename (lessons showing it follow) or move to another collection.
export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, libraryFilePatch);
    if (input.collectionId) await prisma.fileCollection.findUniqueOrThrow({ where: { id: input.collectionId }, select: { id: true } });
    const row = await prisma.libraryFile.update({ where: { id: params.id }, data: input, include: libraryFileInclude });
    if (input.title) await refreshLessonsUsingFile(row);
    return toLibraryFile(row, await fileUsage());
  },
  { roles: ['admin'] }
);

// Refused while a lesson shows it. To the Bin: the PDF stays on Bunny until the entry is purged.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    await assertFileUnused(params.id);
    return binFile(params.id, caller);
  },
  { roles: ['admin'] }
);
