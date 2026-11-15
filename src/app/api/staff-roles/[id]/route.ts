import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { staffRoleInput } from '@/server/schemas';
import { toStaffRole } from '@/server/serializers';

type Params = { id: string };
const include = { _count: { select: { users: true } } } as const;

// A changed role applies to its people on their next request (admin writes clear the session cache).
export const PATCH = route<Params>(
  async (req, { params }) => toStaffRole(await prisma.staffRole.update({ where: { id: params.id }, data: await parseBody(req, staffRoleInput), include })),
  { roles: ['admin'] }
);

// Refused while someone has it: deleting it would make them full admins.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    const users = await prisma.user.count({ where: { staffRoleId: params.id } });
    if (users) throw new ApiError(409, `${users} ${users === 1 ? 'person has' : 'people have'} this role. Give them another role first.`);
    await prisma.staffRole.delete({ where: { id: params.id } });
  },
  { roles: ['admin'] }
);
