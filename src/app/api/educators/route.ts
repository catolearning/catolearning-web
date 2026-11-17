import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorInput } from '@/server/schemas';
import { educatorInclude, toEducator } from '@/server/serializers';
import { setEducatorAccount } from '@/server/educatorAccounts';

// Educator profiles, shown on their courses. Only admins manage them.
export const GET = route(
  async () => {
    const rows = await prisma.educator.findMany({ include: educatorInclude, orderBy: { createdAt: 'asc' } });
    return rows.map(toEducator);
  },
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const { imageUrl, signInEmail, abilities, ...input } = await parseBody(req, educatorInput);
    const id = await prisma.$transaction(async (tx) => {
      const educator = await tx.educator.create({ data: { ...input, ...abilities, image: imageUrl } });
      if (signInEmail) await setEducatorAccount(tx, educator, signInEmail);
      return educator.id;
    });
    return toEducator(await prisma.educator.findUniqueOrThrow({ where: { id }, include: educatorInclude }));
  },
  { roles: ['admin'] }
);
