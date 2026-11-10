import { deleteDocument } from '@/server/bunnyStorage';
import { prisma } from '@/server/db';
import { assertFileUnused, fileUsage, refreshLessonsUsingFile } from '@/server/fileLibrary';
import { parseBody, route } from '@/server/guard';
import { libraryFilePatch } from '@/server/schemas';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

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

// Refused while a lesson shows it. The row goes first; a failed Bunny delete only leaves an orphaned file.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    await assertFileUnused(params.id);
    await prisma.libraryFile.delete({ where: { id: params.id } });
    await deleteDocument(params.id).catch((error) => console.error(error));
  },
  { roles: ['admin'] }
);
