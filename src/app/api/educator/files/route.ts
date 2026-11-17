import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { abilitiesOf, fileCollectionFor } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { addPdfToCollection } from '@/server/fileLibrary';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

// Uploads one PDF (form fields "file" and "collectionId") into a collection the educator may upload to.
// It's theirs, and pending until an admin approves it unless that's off for them.
export const POST = route(
  async (req, { caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const form = await req.formData().catch(() => null);
    const file = form?.get('file');
    const collectionId = form?.get('collectionId');
    if (!(file instanceof File) || typeof collectionId !== 'string') throw new ApiError(400, 'Send the PDF as "file" and its collection as "collectionId"');
    const { collection, access } = await fileCollectionFor(educatorId, collectionId);
    if (!access.canUpload) throw new ApiError(403, 'You can’t upload to this collection');
    const { uploadsNeedApproval } = await abilitiesOf(educatorId);
    const created = await addPdfToCollection(collection.id, file, { uploadedById: educatorId, approval: uploadsNeedApproval ? 'pending' : 'approved' });
    return toLibraryFile(await prisma.libraryFile.findUniqueOrThrow({ where: { id: created.id }, include: libraryFileInclude }), new Map());
  },
  { roles: ['educator'] }
);
