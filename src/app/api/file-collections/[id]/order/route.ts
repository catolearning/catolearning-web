import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { fileOrderInput } from '@/server/schemas';

type Params = { id: string };

// The collection's files in their new order (dragged on its page), like a video collection's.
export const PUT = route<Params>(
  async (req, { params }) => {
    const { fileIds } = await parseBody(req, fileOrderInput);
    const files = await prisma.libraryFile.findMany({ where: { collectionId: params.id }, select: { id: true } });
    const current = new Set(files.map((f) => f.id));
    if (fileIds.length !== current.size || fileIds.some((id) => !current.has(id))) throw new ApiError(409, 'The collection changed. Reload and try again');
    await prisma.$transaction(fileIds.map((id, position) => prisma.libraryFile.update({ where: { id }, data: { position } })));
  },
  { roles: ['admin'] }
);
