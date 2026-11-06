import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { logWhere } from '@/server/logQuery';
import { toLogEntry } from '@/server/serializers';

const PAGE_SIZE = 50;

// Newest first, PAGE_SIZE at a time; `before` is the previous page's last id.
export const GET = route(
  async (req) => {
    const params = searchParams(req);
    const before = params.get('before');
    const rows = await prisma.log.findMany({
      where: logWhere(params),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE_SIZE + 1,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE_SIZE);
    const userIds = [...new Set(page.map((row) => row.userId).filter((id): id is string => Boolean(id)))];
    const users = new Map((await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true } })).map((u) => [u.id, u]));
    return { items: page.map((row) => toLogEntry(row, users)), nextCursor: rows.length > PAGE_SIZE ? page[page.length - 1].id : null };
  },
  { roles: ['admin'] }
);
