import { ApiError } from '@/api/errors';
import { adminEmails } from '@/server/auth';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

type Params = { id: string };

// Removing an admin makes them a student again; their account, enrollments
// and payments stay. Roles are read on every request, so it applies at once.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    // Also guarantees at least one admin is left: the caller is one.
    if (params.id === caller!.id) throw new ApiError(409, "You can't remove yourself. Ask another admin to do it.");
    const row = await prisma.user.findUniqueOrThrow({ where: { id: params.id, role: 'admin' } });
    if (adminEmails().includes(row.email.toLowerCase())) {
      throw new ApiError(409, `${row.email} is set in ADMIN_EMAILS on the server, so remove it there`);
    }
    await prisma.user.update({ where: { id: row.id }, data: { role: 'student' } });
  },
  { roles: ['admin'] }
);
