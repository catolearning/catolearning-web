import 'server-only';
import { formatClock } from '@/shared/lib/format';
import {
  bunnyConfigured,
  createBunnyCollection,
  listBunnyCollections,
  listBunnyVideos,
  toVideoStatus,
  updateBunnyVideo,
  type BunnyCollection,
  type BunnyVideo,
} from './bunny';
import { binnedBunnyIds } from './bin';
import { idList, prisma } from './db';
import { guidsUsedByLessons, refreshLessonsUsing } from './library';

// The admin Video Library mirrors Bunny Stream: each Bunny collection is a
// library, and videos in no collection go into one "Uncategorized" library.
// Videos uploaded or edited on the bunny.net dashboard show up here on the
// next sync. The library's video order is ours (Bunny has none), so it's kept.

/** Library.collectionId of the library holding videos that are in no collection. */
export const BUNNY_UNCATEGORIZED = 'uncategorized';
const UNCATEGORIZED_NAME = 'Uncategorized';

// One page load fires several list requests; they share one sync, and
// syncs closer together than this are skipped.
const MIN_INTERVAL_MS = 10_000;

const globalForSync = globalThis as unknown as { bunnySync?: { running?: Promise<void>; finishedAt: number } };

/** Pulls collections and videos from Bunny. Failures are logged, so the library still serves its last synced rows. */
export function syncWithBunny(): Promise<void> {
  if (!bunnyConfigured()) return Promise.resolve();
  const state = (globalForSync.bunnySync ??= { finishedAt: 0 });
  if (state.running) return state.running;
  if (Date.now() - state.finishedAt < MIN_INTERVAL_MS) return Promise.resolve();
  state.running = sync()
    .catch((error) => console.error('Bunny sync failed:', error))
    .finally(() => {
      state.running = undefined;
      state.finishedAt = Date.now();
    });
  return state.running;
}

async function sync() {
  await adoptLocalLibraries();
  const [allCollections, allVideos, binned] = await Promise.all([listBunnyCollections(), listBunnyVideos(), binnedBunnyIds()]);
  // Binned videos and collections stay on Bunny until purged; to the library they're gone.
  const collections = allCollections.filter((c) => !binned.collectionIds.has(c.guid));
  const videos = allVideos.filter((v) => !binned.videoGuids.has(v.guid) && !(v.collectionId && binned.collectionIds.has(v.collectionId)));
  const rowIds = await syncVideos(videos);
  await syncLibraries(collections, videos, rowIds);
}

// Libraries made before the mirror (or while Bunny wasn't configured) get a
// collection of their own, and their videos are moved into it.
async function adoptLocalLibraries() {
  const libraries = await prisma.library.findMany({ where: { collectionId: null } });
  for (const library of libraries) {
    const collection = await createBunnyCollection(library.name);
    const videos = await prisma.video.findMany({ where: { id: { in: idList(library.videoIds) } }, select: { videoId: true } });
    await Promise.allSettled(videos.map((v) => updateBunnyVideo(v.videoId, { collectionId: collection.guid })));
    await prisma.library.update({ where: { id: library.id }, data: { collectionId: collection.guid } });
  }
}

const thumbnailFrameOf = (fileName: string | null) => Number(/^thumbnail_([1-5])\.jpg$/.exec(fileName ?? '')?.[1] ?? 0);

const videoData = (video: BunnyVideo) => ({
  fileName: video.title,
  durationSeconds: Math.round(video.length),
  fileSizeBytes: video.storageSize,
  status: toVideoStatus(video.status),
  thumbnailFrame: thumbnailFrameOf(video.thumbnailFileName),
  // Same shapes as ChapterMarker/CaptionTrack, left unannotated so Prisma accepts them as JSON.
  chapters: (video.chapters ?? []).map((c) => ({ time: formatClock(c.start), label: c.title })),
  captions: (video.captions ?? []).map((c) => ({ language: c.srclang, label: c.label })),
});

const sameData = (a: ReturnType<typeof videoData>, b: Record<keyof ReturnType<typeof videoData>, unknown>) =>
  (Object.keys(a) as (keyof typeof a)[]).every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]));

/** Creates, updates and removes Video rows to match Bunny. Returns Bunny GUID -> row id. */
async function syncVideos(videos: BunnyVideo[]) {
  const rows = await prisma.video.findMany();
  const rowByGuid = new Map(rows.map((r) => [r.videoId, r]));
  const rowIds = new Map<string, string>();

  for (const video of videos) {
    const data = videoData(video);
    const row = rowByGuid.get(video.guid);
    if (!row) {
      const created = await prisma.video.create({ data: { ...data, videoId: video.guid, createdAt: new Date(video.dateUploaded) } });
      rowIds.set(video.guid, created.id);
      continue;
    }
    rowIds.set(video.guid, row.id);
    if (sameData(data, row)) continue;
    // Lessons keep a copy of the video's settings.
    await refreshLessonsUsing(await prisma.video.update({ where: { id: row.id }, data }));
  }

  // Deleted on Bunny. A row a lesson still points at stays, so the course
  // editor can still show which lesson lost its video.
  const live = new Set(videos.map((v) => v.guid));
  const gone = rows.filter((r) => !live.has(r.videoId));
  if (gone.length) {
    const used = await guidsUsedByLessons();
    await prisma.video.deleteMany({ where: { id: { in: gone.filter((r) => !used.has(r.videoId)).map((r) => r.id) } } });
  }
  return rowIds;
}

async function syncLibraries(collections: BunnyCollection[], videos: BunnyVideo[], rowIds: Map<string, string>) {
  const members = new Map<string, BunnyVideo[]>();
  for (const video of [...videos].sort((a, b) => a.dateUploaded.localeCompare(b.dateUploaded))) {
    const key = video.collectionId || BUNNY_UNCATEGORIZED;
    members.set(key, [...(members.get(key) ?? []), video]);
  }
  const wanted = collections.map((c) => ({ collectionId: c.guid, name: c.name }));
  if (members.has(BUNNY_UNCATEGORIZED)) wanted.push({ collectionId: BUNNY_UNCATEGORIZED, name: UNCATEGORIZED_NAME });

  const libraries = await prisma.library.findMany();
  const libraryByCollection = new Map(libraries.map((l) => [l.collectionId, l]));

  for (const { collectionId, name } of wanted) {
    const memberIds = (members.get(collectionId) ?? []).flatMap((v) => rowIds.get(v.guid) ?? []);
    const library = libraryByCollection.get(collectionId);
    // Keep our order for videos still in the collection; new ones go last.
    const kept = library ? idList(library.videoIds).filter((id) => memberIds.includes(id)) : [];
    const videoIds = [...kept, ...memberIds.filter((id) => !kept.includes(id))];
    if (!library) {
      await prisma.library.create({ data: { collectionId, name, videoIds } });
      continue;
    }
    // Uncategorized isn't a Bunny collection, so a rename of it stays ours.
    const newName = collectionId === BUNNY_UNCATEGORIZED ? library.name : name;
    if (newName !== library.name || JSON.stringify(videoIds) !== JSON.stringify(idList(library.videoIds))) {
      await prisma.library.update({ where: { id: library.id }, data: { name: newName, videoIds } });
    }
  }

  // Collections deleted on Bunny (their videos were moved or deleted above).
  await prisma.library.deleteMany({ where: { collectionId: { notIn: wanted.map((w) => w.collectionId) } } });
}
