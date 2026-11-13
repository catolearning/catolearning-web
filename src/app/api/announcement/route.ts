import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { heroAnnouncementInput } from '@/server/schemas';
import { toAnnouncement } from '@/server/serializers';

// The home hero's announcement line: one row. Visitors get it only while it's switched on and has text
// (null otherwise), from the public cache; admins get the row as stored, to edit it.
const ID = 'home';
const load = () => prisma.announcement.findUnique({ where: { id: ID } });

export const GET = route(
  async (_req, { caller }) => {
    if (caller?.role === 'admin') return toAnnouncement(await load());
    const row = await cachedPublic('announcement', load);
    return row?.active && row.text ? { text: row.text, href: row.href } : null;
  },
  { public: true },
);

// Saving clears the public cache (route() does for admin writes), so the hero shows it at once.
export const PUT = route(
  async (req) => {
    const input = await parseBody(req, heroAnnouncementInput);
    const row = await prisma.announcement.upsert({ where: { id: ID }, create: { id: ID, ...input }, update: input });
    return toAnnouncement(row);
  },
  { roles: ['admin'] },
);
