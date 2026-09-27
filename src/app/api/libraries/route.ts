import { prisma } from '@/server/db';
import { assertOwner, parseBody, route, scopedEducatorId, searchParams } from '@/server/guard';
import { libraryInput } from '@/server/schemas';
import { toLibrary } from '@/server/serializers';

export const GET = route(
  async (req, { caller }) => {
    const educatorId = scopedEducatorId(caller!, searchParams(req).get('educatorId'));
    const rows = await prisma.library.findMany({ where: educatorId ? { educatorId } : {}, orderBy: { createdAt: 'asc' } });
    return rows.map(toLibrary);
  },
  { roles: ['instructor', 'admin'] }
);

export const POST = route(
  async (req, { caller }) => {
    const input = await parseBody(req, libraryInput);
    assertOwner(caller, input.educatorId);
    return toLibrary(await prisma.library.create({ data: input }));
  },
  { roles: ['instructor', 'admin'] }
);
