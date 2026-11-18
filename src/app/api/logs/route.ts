import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { logWhere } from '@/server/logQuery';
import { pageRequest } from '@/server/paging';
import { toLogEntry } from '@/server/serializers';

// Newest first, one numbered page at a time (?page=, ?size=), with how many match in all.
export const GET = route(
  async (req) => {
    const params = searchParams(req);
    const paging = pageRequest(req) ?? { skip: 0, size: 50 };
    const where = logWhere(params);
    const [page, total] = await Promise.all([
      prisma.log.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: paging.skip, take: paging.size }),
      prisma.log.count({ where }),
    ]);
    const userIds = [...new Set(page.map((row) => row.userId).filter((id): id is string => Boolean(id)))];
    const users = new Map((await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true } })).map((u) => [u.id, u]));
    return { items: page.map((row) => toLogEntry(row, users)), total };
  },
  { roles: ['admin'] }
);
