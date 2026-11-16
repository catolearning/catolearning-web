import { binCollege } from '@/server/bin';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { collegePatch } from '@/server/schemas';
import { collegeInclude, toCollege } from '@/server/serializers';

type Params = { id: string };

export const GET = route<Params>(
  async (_req, { params }) => toCollege(await prisma.college.findUniqueOrThrow({ where: { id: params.id }, include: collegeInclude })),
  { roles: ['admin'] }
);

// Changing the code changes the join link: links already shared stop working.
export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, collegePatch);
    const row = await prisma.college.update({ where: { id: params.id }, data: input, include: collegeInclude });
    return toCollege(row);
  },
  { roles: ['admin'] }
);

// To the Bin: its students are no longer grouped under it, and are again if it's restored.
export const DELETE = route<Params>(async (_req, { params, caller }) => binCollege(params.id, caller), { roles: ['admin'] });
