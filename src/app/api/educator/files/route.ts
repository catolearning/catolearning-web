import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { educatorFileCollection } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { addPdfToCollection } from '@/server/fileLibrary';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

// Uploads one PDF into the educator's own collection (made on their first upload).
export const POST = route(
  async (req, { caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const file = (await req.formData().catch(() => null))?.get('file');
    if (!(file instanceof File)) throw new ApiError(400, 'Send the PDF as form data under "file"');
    const collection = await educatorFileCollection(educatorId, true);
    const created = await addPdfToCollection(collection!.id, file);
    return toLibraryFile(await prisma.libraryFile.findUniqueOrThrow({ where: { id: created.id }, include: libraryFileInclude }), new Map());
  },
  { roles: ['educator'] }
);
