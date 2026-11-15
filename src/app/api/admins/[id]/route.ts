import { ApiError } from '@/api/errors';
import { adminEmails } from '@/server/auth';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { adminPatch } from '@/server/schemas';
import { adminInclude, toAdmin } from '@/server/serializers';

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
    await prisma.user.update({ where: { id: row.id }, data: { role: 'student', staffRoleId: null } });
  },
  { roles: ['admin'] }
);

// Gives an admin a staff role (limited to its pages) or makes them a full admin (null).
// It applies to their next request: admin writes clear the session cache.
export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const { staffRoleId } = await parseBody(req, adminPatch);
    if (params.id === caller!.id) throw new ApiError(409, "You can't change your own access. Ask another full admin.");
    const row = await prisma.user.findUniqueOrThrow({ where: { id: params.id, role: 'admin' } });
    if (staffRoleId && adminEmails().includes(row.email.toLowerCase())) {
      throw new ApiError(409, `${row.email} is in ADMIN_EMAILS on the server, so it's always a full admin`);
    }
    const updated = await prisma.user.update({ where: { id: row.id }, data: { staffRoleId }, include: adminInclude });
    return toAdmin(updated, caller!, adminEmails());
  },
  { roles: ['admin'] }
);
