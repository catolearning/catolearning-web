import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { toActivityEntry } from '@/server/serializers';

const PAGE_SIZE = 50;
const RANGES: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30, '365d': 365 };

// Who changed what in the admin panel, newest first, PAGE_SIZE at a time; `before` is the previous
// page's last id. The first page also lists everyone with activity in the range, for the person filter.
export const GET = route(
  async (req) => {
    const params = searchParams(req);
    const before = params.get('before');
    const days = RANGES[params.get('range') ?? ''] ?? 7;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const search = params.get('search')?.trim();
    const where: Prisma.AdminActivityWhereInput = {
      createdAt: { gte: since },
      ...(params.get('user') ? { userId: params.get('user')! } : {}),
      ...(params.get('page') ? { page: params.get('page')! } : {}),
      ...(params.get('action') ? { action: params.get('action')! } : {}),
      // Every typed word, in any order, in the thing's title or kind (contains ignores ASCII case in SQLite).
      ...(search ? { AND: search.split(/\s+/).map((word) => ({ OR: [{ label: { contains: word } }, { target: { contains: word } }, { targetId: word }] })) } : {}),
    };
    const rows = await prisma.adminActivity.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE_SIZE + 1,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE_SIZE);
    const actors = before ? [] : await prisma.adminActivity.groupBy({ by: ['userId'], where: { createdAt: { gte: since } } });
    const userIds = [...new Set([...page.map((row) => row.userId), ...actors.map((a) => a.userId)])];
    const users = new Map(
      (await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true, image: true } })).map((u) => [u.id, u])
    );
    return {
      items: page.map((row) => toActivityEntry(row, users)),
      nextCursor: rows.length > PAGE_SIZE ? page[page.length - 1].id : null,
      ...(before
        ? {}
        : {
            people: actors
              .map((a) => ({ _id: a.userId, name: users.get(a.userId)?.name || users.get(a.userId)?.email || 'Deleted account' }))
              .sort((a, b) => a.name.localeCompare(b.name)),
          }),
    };
  },
  { roles: ['admin'] }
);
