import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { addPdfToCollection } from '@/server/fileLibrary';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

type Params = { id: string };

// Uploads one PDF into the collection (addPdfToCollection: Bunny Storage, then the row).
export const POST = route<Params>(
  async (req, { params }) => {
    const collection = await prisma.fileCollection.findUniqueOrThrow({ where: { id: params.id }, select: { id: true } });
    const file = (await req.formData().catch(() => null))?.get('file');
    if (!(file instanceof File)) throw new ApiError(400, 'Send the PDF as form data under "file"');
    const created = await addPdfToCollection(collection.id, file);
    const row = await prisma.libraryFile.findUniqueOrThrow({ where: { id: created.id }, include: libraryFileInclude });
    return toLibraryFile(row, new Map());
  },
  { roles: ['admin'] }
);
