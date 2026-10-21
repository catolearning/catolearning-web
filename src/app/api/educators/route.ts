import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorInput } from '@/server/schemas';
import { educatorInclude, toEducator } from '@/server/serializers';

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
    const { imageUrl, ...input } = await parseBody(req, educatorInput);
    return toEducator(await prisma.educator.create({ data: { ...input, image: imageUrl }, include: educatorInclude }));
  },
  { roles: ['admin'] }
);
