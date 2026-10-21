import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { libraryInput } from '@/server/schemas';
import { toLibrary } from '@/server/serializers';

export const GET = route(
  async () => {
    const rows = await prisma.library.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(toLibrary);
  },
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const input = await parseBody(req, libraryInput);
    return toLibrary(await prisma.library.create({ data: input }));
  },
  { roles: ['admin'] }
);
