import type { EducatorMedia } from '@/features/educator/types';
import { bunnyConfigured } from '@/server/bunny';
import { syncWithBunny } from '@/server/bunny-sync';
import { idList, prisma } from '@/server/db';
import { educatorFileCollection, educatorVideoLibrary, teamOf } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { fileUsage } from '@/server/fileLibrary';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile, toVideo } from '@/server/serializers';

// One educator's videos (in their collection's order) and PDFs.
async function mediaOf(educatorId: string, usage: Map<string, number>) {
  const [library, collection] = await Promise.all([educatorVideoLibrary(educatorId), educatorFileCollection(educatorId)]);
  const ids = library ? idList(library.videoIds) : [];
  const [videos, files] = await Promise.all([
    ids.length ? prisma.video.findMany({ where: { id: { in: ids } } }) : [],
    collection ? prisma.libraryFile.findMany({ where: { collectionId: collection.id }, include: libraryFileInclude, orderBy: { position: 'asc' } }) : [],
  ]);
  const byId = new Map(videos.map((v) => [v.id, v]));
  return {
    library: library ? { _id: library.id, name: library.name } : null,
    videos: ids.flatMap((id) => (byId.has(id) ? [toVideo(byId.get(id)!)] : [])),
    collection: collection ? { _id: collection.id, name: collection.name } : null,
    files: files.map((f) => toLibraryFile(f, usage)),
  };
}

// The educator's own videos and PDFs (none until their first upload) and their teammates', for their
// media pages and the course editor's pools. Admins can look with ?as=.
export const GET = route(
  async (req, { caller }): Promise<EducatorMedia> => {
    const educatorId = educatorIdFor(caller, req);
    // Picks up encoding that finished since (at most every 10s).
    if (bunnyConfigured()) await syncWithBunny().catch(() => undefined);
    const [usage, team] = await Promise.all([fileUsage(), teamOf(educatorId)]);
    const mine = await mediaOf(educatorId, usage);
    const members = await Promise.all(team.teammates.map(async (t) => ({ educator: { _id: t.id, name: t.name }, ...(await mediaOf(t.id, usage)) })));
    return {
      library: mine.library,
      videos: mine.videos,
      collection: mine.collection,
      files: mine.files,
      uploadsReady: bunnyConfigured(),
      team: team.name ? { name: team.name, members: members.map(({ educator, videos, files }) => ({ educator, videos, files })) } : null,
    };
  },
  { roles: ['educator', 'admin'] }
);
