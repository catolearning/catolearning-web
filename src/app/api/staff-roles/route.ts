import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { staffRoleInput } from '@/server/schemas';
import { toStaffRole } from '@/server/serializers';

const include = { _count: { select: { users: true } } } as const;

// Staff roles (full admins only, src/server/permissions.ts).
export const GET = route(async () => (await prisma.staffRole.findMany({ include, orderBy: { name: 'asc' } })).map(toStaffRole), { roles: ['admin'] });

export const POST = route(
  async (req) => toStaffRole(await prisma.staffRole.create({ data: await parseBody(req, staffRoleInput), include })),
  { roles: ['admin'] }
);
