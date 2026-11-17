import { ApiError } from '@/api/errors';
import { adminEmails } from '@/server/auth';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { adminInput } from '@/server/schemas';
import { adminInclude, toAdmin } from '@/server/serializers';

export const GET = route(
  async (_req, { caller }) => {
    const rows = await prisma.user.findMany({ where: { role: 'admin' }, include: adminInclude, orderBy: { createdAt: 'asc' } });
    const config = adminEmails();
    return rows.map((row) => toAdmin(row, caller!, config));
  },
  { roles: ['admin'] }
);

// Promotes the account with this email (as a full admin, or limited to a staff role), or creates it
// ahead of time: Google verifies emails, so that person's first sign-in links to it.
// Staff and roles are for full admins only (src/server/permissions.ts).
export const POST = route(
  async (req, { caller }) => {
    const { email, staffRoleId } = await parseBody(req, adminInput);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing?.role === 'admin') throw new ApiError(409, `${email} is already an admin`);
    if (existing?.role === 'educator') throw new ApiError(409, `${email} signs in as an educator. Remove it from that educator on the Educators page first.`);
    if (staffRoleId && adminEmails().includes(email.toLowerCase())) throw new ApiError(409, `${email} is in ADMIN_EMAILS on the server, so it's always a full admin`);
    const data = { role: 'admin' as const, staffRoleId };
    const row = existing
      ? await prisma.user.update({ where: { id: existing.id }, data, include: adminInclude })
      : await prisma.user.create({ data: { email, ...data }, include: adminInclude });
    return toAdmin(row, caller!, adminEmails());
  },
  { roles: ['admin'] }
);
