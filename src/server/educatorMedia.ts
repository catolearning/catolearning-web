import 'server-only';
import { ApiError } from '@/api/errors';
import { bunnyConfigured, createBunnyCollection, createBunnyVideo } from './bunny';
import { BUNNY_UNCATEGORIZED } from './bunny-sync';
import { idList, prisma } from './db';

// Educators work in the admin's one Video Library and File Library. They see the collections they
// created (Library/FileCollection.educatorId) and those an admin shared with them (LibraryGrant,
// FileCollectionGrant), and do only what their switches allow (Educator.canCreateCollections,
// canUpload, canEditOwnUploads). An upload records its educator (uploadedById) and, unless their
// uploadsNeedApproval switch is off, waits as "pending" until an admin approves it: until then nobody
// can use it in a lesson, not even in a draft.

export type Access = { canUpload: boolean; createdByMe: boolean };

export async function abilitiesOf(educatorId: string) {
  return prisma.educator.findUniqueOrThrow({
    where: { id: educatorId },
    select: { canCreateCollections: true, canUpload: true, canEditOwnUploads: true, uploadsNeedApproval: true },
  });
}

/** Who can see a collection: the educator who made it, or one it's shared with. */
const visibleTo = (educatorId: string) => ({ OR: [{ educatorId }, { grants: { some: { educatorId } } }] });

const accessOf = (row: { educatorId: string | null; grants: { canUpload: boolean }[] }, educatorId: string, mayUpload: boolean): Access => {
  const createdByMe = row.educatorId === educatorId;
  return { createdByMe, canUpload: mayUpload && (createdByMe || row.grants.some((g) => g.canUpload)) };
};

/** The video collections an educator can see, with what they may do in each. */
export async function videoCollectionsFor(educatorId: string) {
  const { canUpload } = await abilitiesOf(educatorId);
  const rows = await prisma.library.findMany({
    where: visibleTo(educatorId),
    include: { grants: { where: { educatorId } } },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((library) => ({ library, access: accessOf(library, educatorId, canUpload) }));
}

/** The PDF collections an educator can see, with what they may do in each. */
export async function fileCollectionsFor(educatorId: string) {
  const { canUpload } = await abilitiesOf(educatorId);
  const rows = await prisma.fileCollection.findMany({
    where: visibleTo(educatorId),
    include: { grants: { where: { educatorId } } },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((collection) => ({ collection, access: accessOf(collection, educatorId, canUpload) }));
}

/** One video collection they can see (404 otherwise, so others' ids aren't confirmed). */
export async function videoCollectionFor(educatorId: string, libraryId: string) {
  const found = (await videoCollectionsFor(educatorId)).find((c) => c.library.id === libraryId);
  if (!found) throw new ApiError(404, 'Collection not found');
  return found;
}

export async function fileCollectionFor(educatorId: string, collectionId: string) {
  const found = (await fileCollectionsFor(educatorId)).find((c) => c.collection.id === collectionId);
  if (!found) throw new ApiError(404, 'Collection not found');
  return found;
}

/** A new video collection of theirs (on Bunny first), if their Create collections switch is on. */
export async function createVideoCollection(educatorId: string, name: string) {
  if (!(await abilitiesOf(educatorId)).canCreateCollections) throw new ApiError(403, 'An admin hasn’t let you create collections');
  if (!bunnyConfigured()) throw new ApiError(503, 'Video uploads aren’t set up on this server');
  const collection = await createBunnyCollection(name);
  return prisma.library.create({ data: { name, collectionId: collection.guid, educatorId } });
}

export async function createFileCollection(educatorId: string, name: string) {
  if (!(await abilitiesOf(educatorId)).canCreateCollections) throw new ApiError(403, 'An admin hasn’t let you create collections');
  return prisma.fileCollection.create({ data: { name, educatorId } });
}

/**
 * Starts an upload into a collection they may upload to: the Bunny video, and its row straight away
 * (theirs, pending unless approval is off for them), so the library sync never adds it as approved.
 */
export async function startVideoUpload(educatorId: string, libraryId: string, fileName: string) {
  const { library, access } = await videoCollectionFor(educatorId, libraryId);
  if (!access.canUpload) throw new ApiError(403, 'You can’t upload to this collection');
  const { uploadsNeedApproval } = await abilitiesOf(educatorId);
  const collectionId = library.collectionId && library.collectionId !== BUNNY_UNCATEGORIZED ? library.collectionId : undefined;
  const video = await createBunnyVideo(fileName, collectionId);
  await prisma.$transaction(async (tx) => {
    const row = await tx.video.create({
      data: { videoId: video.guid, fileName, status: 'uploading', uploadedById: educatorId, approval: uploadsNeedApproval ? 'pending' : 'approved' },
    });
    const { videoIds } = await tx.library.findUniqueOrThrow({ where: { id: library.id }, select: { videoIds: true } });
    await tx.library.update({ where: { id: library.id }, data: { videoIds: [...idList(videoIds), row.id] } });
  });
  return video.guid;
}

/** A video they uploaded (by Bunny id, for the uploader's status checks), or 404. */
export async function ownUploadByGuid(educatorId: string, guid: string) {
  const video = await prisma.video.findFirst({ where: { videoId: guid, uploadedById: educatorId } });
  if (!video) throw new ApiError(404, 'Video not found');
  return video;
}

/** A video they uploaded and may change (their Rename and delete switch), or 404/403. */
export async function editableVideo(educatorId: string, id: string) {
  const video = await prisma.video.findFirst({ where: { id, uploadedById: educatorId } });
  if (!video) throw new ApiError(404, 'Video not found');
  // A rejected upload can always be cleared away.
  if (!(await abilitiesOf(educatorId)).canEditOwnUploads && video.approval !== 'rejected') throw new ApiError(403, 'An admin hasn’t let you change your uploads');
  return video;
}

export async function editableFile(educatorId: string, id: string) {
  const file = await prisma.libraryFile.findFirst({ where: { id, uploadedById: educatorId } });
  if (!file) throw new ApiError(404, 'File not found');
  if (!(await abilitiesOf(educatorId)).canEditOwnUploads && file.approval !== 'rejected') throw new ApiError(403, 'An admin hasn’t let you change your uploads');
  return file;
}

/** What an educator may put in lessons: the approved videos and PDFs in collections they can see, by collection. */
export async function usableMedia(educatorId: string) {
  const [videoCollections, fileCollections] = await Promise.all([videoCollectionsFor(educatorId), fileCollectionsFor(educatorId)]);
  const rowIds = videoCollections.flatMap((c) => idList(c.library.videoIds));
  const [videos, files] = await Promise.all([
    rowIds.length ? prisma.video.findMany({ where: { id: { in: rowIds }, approval: 'approved' } }) : [],
    prisma.libraryFile.findMany({ where: { collectionId: { in: fileCollections.map((c) => c.collection.id) }, approval: 'approved' }, orderBy: { position: 'asc' } }),
  ]);
  const byId = new Map(videos.map((v) => [v.id, v]));
  return {
    videoCollections: videoCollections.map(({ library }) => ({ id: library.id, name: library.name, videos: idList(library.videoIds).flatMap((id) => byId.get(id) ?? []) })),
    fileCollections: fileCollections.map(({ collection }) => ({ id: collection.id, name: collection.name, files: files.filter((f) => f.collectionId === collection.id) })),
  };
}

/** The Bunny video ids and PDF ids an educator may put in lessons (usableMedia). */
export async function usableMediaIds(educatorId: string) {
  const media = await usableMedia(educatorId);
  return {
    videoIds: new Set(media.videoCollections.flatMap((c) => c.videos.map((v) => v.videoId))),
    fileIds: new Set(media.fileCollections.flatMap((c) => c.files.map((f) => f.id))),
  };
}

/** The other educators teaching a course (its main one and co-educators, not this one). */
export async function courseColleagues(courseId: string, educatorId: string) {
  const course = await prisma.course.findUniqueOrThrow({
    where: { id: courseId },
    select: { educator: { select: { id: true, name: true } }, coEducators: { orderBy: { position: 'asc' }, select: { educator: { select: { id: true, name: true } } } } },
  });
  return [course.educator, ...course.coEducators.map((c) => c.educator)].filter((e) => e.id !== educatorId);
}

/** What an educator may put in one of their courses: what they can use, and what its other educators can. */
export async function courseMediaIds(courseId: string, educatorId: string) {
  const mine = await usableMediaIds(educatorId);
  for (const colleague of await courseColleagues(courseId, educatorId)) {
    const theirs = await usableMediaIds(colleague.id);
    theirs.videoIds.forEach((id) => mine.videoIds.add(id));
    theirs.fileIds.forEach((id) => mine.fileIds.add(id));
  }
  return mine;
}
