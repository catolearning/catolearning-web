import { prisma } from '@/server/db';
import { purgeExpired, purgeFromBin } from '@/server/bin';
import { route } from '@/server/guard';
import { toBinEntry } from '@/server/serializers';

// Deleted content waiting to be restored, newest first. Anything past its
// 7 days is purged first, so the list never shows what's already gone.
export const GET = route(
  async () => {
    await purgeExpired();
    const rows = await prisma.binItem.findMany({ orderBy: { deletedAt: 'desc' } });
    const ids = [...new Set(rows.flatMap((r) => r.deletedBy ?? []))];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } });
    const names = new Map(users.map((u) => [u.id, u.name || u.email]));
    return rows.map((row) => toBinEntry(row, names));
  },
  { roles: ['admin'] }
);

// Empty the Bin: everything in it is deleted for good, with its files on Bunny.
export const DELETE = route(
  async () => {
    const rows = await prisma.binItem.findMany({ select: { id: true } });
    for (const { id } of rows) await purgeFromBin(id);
  },
  { roles: ['admin'] }
);
