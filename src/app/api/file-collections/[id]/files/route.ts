import { ApiError } from '@/api/errors';
import { saveDocument } from '@/server/bunnyStorage';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

type Params = { id: string };

// Uploads one PDF into the collection: the bytes go to Bunny Storage, the
// row (title from the file name) stays here.
export const POST = route<Params>(
  async (req, { params }) => {
    const collection = await prisma.fileCollection.findUniqueOrThrow({ where: { id: params.id }, select: { id: true } });
    const file = (await req.formData().catch(() => null))?.get('file');
    if (!(file instanceof File)) throw new ApiError(400, 'Send the PDF as form data under "file"');
    const { documentId, sizeBytes } = await saveDocument(Buffer.from(await file.arrayBuffer()));
    const row = await prisma.libraryFile.create({
      data: { id: documentId, title: file.name.replace(/\.pdf$/i, '').trim() || 'Document', fileName: file.name, sizeBytes, collectionId: collection.id },
      include: libraryFileInclude,
    });
    return toLibraryFile(row, new Map());
  },
  { roles: ['admin'] }
);
