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

// Promotes the account with this email, or creates it ahead of time: Google
// verifies emails, so that person's first sign-in links to it.
export const POST = route(
  async (req, { caller }) => {
    const { email } = await parseBody(req, adminInput);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing?.role === 'admin') throw new ApiError(409, `${email} is already an admin`);
    const row = existing
      ? await prisma.user.update({ where: { id: existing.id }, data: { role: 'admin' }, include: adminInclude })
      : await prisma.user.create({ data: { email, role: 'admin' }, include: adminInclude });
    return toAdmin(row, caller!, adminEmails());
  },
  { roles: ['admin'] }
);
