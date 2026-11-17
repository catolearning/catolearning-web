import 'server-only';
import { ApiError } from '@/api/errors';
import { bunnyConfigured, createBunnyCollection } from './bunny';
import { idList, prisma } from './db';

// Each educator's own video collection (a Bunny Stream collection, a Library row with educatorId) and
// PDF collection (a FileCollection with educatorId), made on their first upload. They upload into them
// and see only them; admins see them in the Video and File Libraries like any other collection.

const nameFor = async (educatorId: string) => {
  const educator = await prisma.educator.findUniqueOrThrow({ where: { id: educatorId }, select: { name: true } });
  return `Educator · ${educator.name}`;
};

/** Their video collection, made (on Bunny too) when `create` is set and they have none yet. */
export async function educatorVideoLibrary(educatorId: string, create = false) {
  const existing = await prisma.library.findUnique({ where: { educatorId } });
  if (existing || !create) return existing;
  if (!bunnyConfigured()) throw new ApiError(503, 'Video uploads aren’t set up on this server');
  const name = await nameFor(educatorId);
  const collection = await createBunnyCollection(name);
  return prisma.library.create({ data: { name, collectionId: collection.guid, educatorId } });
}

/** Their PDF collection, made when `create` is set and they have none yet. */
export async function educatorFileCollection(educatorId: string, create = false) {
  const existing = await prisma.fileCollection.findUnique({ where: { educatorId } });
  if (existing || !create) return existing;
  return prisma.fileCollection.create({ data: { name: await nameFor(educatorId), educatorId } });
}

/** One of their videos (by row id), or 404. */
export async function ownVideo(educatorId: string, id: string) {
  const library = await educatorVideoLibrary(educatorId);
  if (!library || !idList(library.videoIds).includes(id)) throw new ApiError(404, 'Video not found');
  return prisma.video.findUniqueOrThrow({ where: { id } });
}

/** One of their PDFs, or 404. */
export async function ownFile(educatorId: string, id: string) {
  const file = await prisma.libraryFile.findFirst({ where: { id, collection: { educatorId } } });
  if (!file) throw new ApiError(404, 'File not found');
  return file;
}

/** The educator and their teammates (an educator in no team shares with no one). */
export async function teamOf(educatorId: string) {
  const educator = await prisma.educator.findUniqueOrThrow({ where: { id: educatorId }, select: { teamId: true, team: { select: { name: true } } } });
  const members = educator.teamId
    ? await prisma.educator.findMany({ where: { teamId: educator.teamId }, select: { id: true, name: true }, orderBy: { name: 'asc' } })
    : [];
  return { name: educator.team?.name ?? null, teammates: members.filter((m) => m.id !== educatorId) };
}

/**
 * The Bunny video ids and PDF ids an educator may put in their lessons: their own uploads and their
 * team's. (Renaming and deleting stay with the uploader: ownVideo/ownFile.)
 */
export async function ownMediaIds(educatorId: string) {
  const ids = [educatorId, ...(await teamOf(educatorId)).teammates.map((t) => t.id)];
  const [libraries, files] = await Promise.all([
    prisma.library.findMany({ where: { educatorId: { in: ids } }, select: { videoIds: true } }),
    prisma.libraryFile.findMany({ where: { collection: { educatorId: { in: ids } } }, select: { id: true } }),
  ]);
  const videoRowIds = libraries.flatMap((l) => idList(l.videoIds));
  const videos = videoRowIds.length ? await prisma.video.findMany({ where: { id: { in: videoRowIds } }, select: { videoId: true } }) : [];
  return { videoIds: new Set(videos.map((v) => v.videoId)), fileIds: new Set(files.map((f) => f.id)) };
}
