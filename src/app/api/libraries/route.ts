import { bunnyConfigured, createBunnyCollection } from '@/server/bunny';
import { syncWithBunny } from '@/server/bunny-sync';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { libraryInput } from '@/server/schemas';
import { toLibrary } from '@/server/serializers';

export const GET = route(
  async () => {
    await syncWithBunny();
    const rows = await prisma.library.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(toLibrary);
  },
  { roles: ['admin'] }
);

// Each library is a Bunny collection. Without Bunny keys it's local only,
// and gets its collection on the first sync once they're set.
export const POST = route(
  async (req) => {
    const input = await parseBody(req, libraryInput);
    const collectionId = bunnyConfigured() ? (await createBunnyCollection(input.name)).guid : null;
    // Upsert: a sync running right now may have already picked up the new collection.
    if (!collectionId) return toLibrary(await prisma.library.create({ data: input }));
    return toLibrary(await prisma.library.upsert({ where: { collectionId }, create: { ...input, collectionId }, update: input }));
  },
  { roles: ['admin'] }
);
