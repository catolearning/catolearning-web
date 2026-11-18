import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { toActivityEntry } from '@/server/serializers';

const SIZES = [25, 50, 100];
const RANGES: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30, '365d': 365 };

// Who changed what in the admin panel, newest first, one numbered page at a time (`pageNo` and `size`;
// `page` here filters by admin page), with how many match and everyone with activity in the range (for
// the person filter).
export const GET = route(
  async (req) => {
    const params = searchParams(req);
    const pageNo = Math.max(1, Math.floor(Number(params.get('pageNo'))) || 1);
    const size = SIZES.includes(Number(params.get('size'))) ? Number(params.get('size')) : 50;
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
    const [page, total, actors] = await Promise.all([
      prisma.adminActivity.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (pageNo - 1) * size, take: size }),
      prisma.adminActivity.count({ where }),
      prisma.adminActivity.groupBy({ by: ['userId'], where: { createdAt: { gte: since } } }),
    ]);
    const userIds = [...new Set([...page.map((row) => row.userId), ...actors.map((a) => a.userId)])];
    const users = new Map(
      (await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true, image: true } })).map((u) => [u.id, u])
    );
    return {
      items: page.map((row) => toActivityEntry(row, users)),
      total,
      people: actors
        .map((a) => ({ _id: a.userId, name: users.get(a.userId)?.name || users.get(a.userId)?.email || 'Deleted account' }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  },
  { roles: ['admin'] }
);
