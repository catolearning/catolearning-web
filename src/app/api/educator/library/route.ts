import type { EducatorLibrary } from '@/features/educator/types';
import { bunnyConfigured } from '@/server/bunny';
import { syncWithBunny } from '@/server/bunny-sync';
import { idList, prisma } from '@/server/db';
import { abilitiesOf, fileCollectionsFor, videoCollectionsFor } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { fileUsage } from '@/server/fileLibrary';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile, toVideo } from '@/server/serializers';

// What an educator sees of the Video and File Libraries: the collections they made or were given,
// what they may do in each, and their items (others' only once approved; their own with its approval).
// Admins can look with ?as=.
export const GET = route(
  async (req, { caller }): Promise<EducatorLibrary> => {
    const educatorId = educatorIdFor(caller, req);
    // Picks up encoding that finished since (at most every 10s).
    if (bunnyConfigured()) await syncWithBunny().catch(() => undefined);
    const [abilities, videoCollections, fileCollections, usage] = await Promise.all([
      abilitiesOf(educatorId),
      videoCollectionsFor(educatorId),
      fileCollectionsFor(educatorId),
      fileUsage(),
    ]);
    const shown = (item: { approval: string; uploadedById: string | null }) => item.approval === 'approved' || item.uploadedById === educatorId;
    const rowIds = videoCollections.flatMap((c) => idList(c.library.videoIds));
    const [videos, files] = await Promise.all([
      rowIds.length ? prisma.video.findMany({ where: { id: { in: rowIds } } }) : [],
      prisma.libraryFile.findMany({ where: { collectionId: { in: fileCollections.map((c) => c.collection.id) } }, include: libraryFileInclude, orderBy: { position: 'asc' } }),
    ]);
    const videoById = new Map(videos.map((v) => [v.id, v]));
    return {
      abilities,
      uploadsReady: bunnyConfigured(),
      videoCollections: videoCollections.map(({ library, access }) => ({
        _id: library.id,
        name: library.name,
        ...access,
        videos: idList(library.videoIds).flatMap((id) => {
          const v = videoById.get(id);
          return v && shown(v) ? [{ ...toVideo(v), uploadedByMe: v.uploadedById === educatorId }] : [];
        }),
      })),
      fileCollections: fileCollections.map(({ collection, access }) => ({
        _id: collection.id,
        name: collection.name,
        ...access,
        files: files.filter((f) => f.collectionId === collection.id && shown(f)).map((f) => ({ ...toLibraryFile(f, usage), uploadedByMe: f.uploadedById === educatorId })),
      })),
    };
  },
  { roles: ['educator', 'admin'] }
);
