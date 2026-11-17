import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { collectionGrantsInput } from '@/server/schemas';

type Params = { id: string };

// Which educators this PDF collection is shared with: Use (see it, use its approved items in lessons) or Use and
// upload. Educators also need their own switches (Upload) to add to it.
export const GET = route<Params>(
  async (_req, { params }) => {
    const rows = await prisma.fileCollectionGrant.findMany({ where: { collectionId: params.id }, select: { educatorId: true, canUpload: true } });
    return rows;
  },
  { roles: ['admin'] }
);

export const PUT = route<Params>(
  async (req, { params }) => {
    const { grants } = await parseBody(req, collectionGrantsInput);
    await prisma.fileCollection.findUniqueOrThrow({ where: { id: params.id }, select: { id: true } });
    const unique = [...new Map(grants.map((g) => [g.educatorId, g])).values()];
    await prisma.$transaction(async (tx) => {
      await tx.fileCollectionGrant.deleteMany({ where: { collectionId: params.id } });
      if (unique.length) await tx.fileCollectionGrant.createMany({ data: unique.map((g) => ({ collectionId: params.id, educatorId: g.educatorId, canUpload: g.canUpload })) });
    });
    return unique;
  },
  { roles: ['admin'] }
);
