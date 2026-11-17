import 'server-only';
import { ApiError } from '@/api/errors';
import type { Lesson, Module } from '@/features/courses/types';
import type { CaptionTrack, ChapterMarker, VideoMeta } from '@/features/library/types';
import type { Prisma } from '@/generated/prisma/client';
import { BUNNY_STATUS, deleteBunnyVideo, getBunnyVideo } from './bunny';
import { idList, prisma } from './db';

export async function findLibrary(id: string) {
  const library = await prisma.library.findUnique({ where: { id } });
  if (!library) throw new ApiError(404, 'library not found');
  return library;
}

/**
 * Registers a finished Bunny upload as a pool video and appends it to the library. Duration and size
 * come from Bunny, not the client. A Bunny sync may have already added the row while it encoded, so
 * this upserts. Used by the admin library and by educators' own uploads.
 */
export async function registerUploadedVideo(libraryId: string, videoId: string, fileName: string) {
  const bunny = await getBunnyVideo(videoId);
  const ready = bunny.status === BUNNY_STATUS.finished || bunny.status === BUNNY_STATUS.resolutionFinished;
  if (!ready) throw new ApiError(409, 'Video is not ready yet');
  return prisma.$transaction(async (tx) => {
    const data = { fileName, durationSeconds: Math.round(bunny.length), fileSizeBytes: bunny.storageSize, status: 'ready' as const };
    const row = await tx.video.upsert({ where: { videoId }, create: { ...data, videoId }, update: data });
    // Re-read inside the transaction so a concurrent upload isn't dropped.
    const { videoIds } = await tx.library.findUniqueOrThrow({ where: { id: libraryId }, select: { videoIds: true } });
    const ids = idList(videoIds);
    if (!ids.includes(row.id)) await tx.library.update({ where: { id: libraryId }, data: { videoIds: [...ids, row.id] } });
    return row;
  });
}

export async function findVideoByGuid(guid: string) {
  const video = await prisma.video.findUnique({ where: { videoId: guid } });
  if (!video) throw new ApiError(404, 'video not found');
  return video;
}

type VideoRow = Prisma.VideoGetPayload<object>;

const metaOf = (row: VideoRow): VideoMeta => ({
  fileName: row.fileName,
  videoId: row.videoId,
  durationSeconds: row.durationSeconds,
  status: row.status,
  thumbnailFrame: row.thumbnailFrame,
  chapters: row.chapters as unknown as ChapterMarker[],
  captions: row.captions as unknown as CaptionTrack[],
});

const mapLessons = (content: Module[], fn: (lesson: Lesson) => Lesson): Module[] =>
  content.map((mod) => ({
    ...mod,
    moduleContent: mod.moduleContent.map((sub) => ({ ...sub, submoduleContent: sub.submoduleContent.map(fn) })),
  }));

const lessonsOf = (content: Module[]) => content.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));

// A lesson keeps a copy of its video's settings, but the library video is
// the source of truth (chapters, captions and thumbnail live on the Bunny
// video itself). Copies are refreshed from it whenever either side is saved.
export async function withCurrentVideoSettings(content: Module[]): Promise<Module[]> {
  const guids = lessonsOf(content).flatMap((l) => l.videoMeta?.videoId ?? []);
  if (!guids.length) return content;
  const rows = await prisma.video.findMany({ where: { videoId: { in: guids } } });
  const byGuid = new Map(rows.map((r) => [r.videoId, metaOf(r)]));
  return mapLessons(content, (l) => (l.videoMeta && byGuid.has(l.videoMeta.videoId) ? { ...l, videoMeta: byGuid.get(l.videoMeta.videoId) } : l));
}

/** After a library video changes, updates the lessons that use it. */
export async function refreshLessonsUsing(video: VideoRow) {
  const courses = await prisma.course.findMany({ select: { id: true, courseContent: true } });
  for (const course of courses) {
    const content = course.courseContent as unknown as Module[];
    if (!lessonsOf(content).some((l) => l.videoMeta?.videoId === video.videoId)) continue;
    const updated = mapLessons(content, (l) => (l.videoMeta?.videoId === video.videoId ? { ...l, videoMeta: metaOf(video) } : l));
    await prisma.course.update({ where: { id: course.id }, data: { courseContent: updated as unknown as Prisma.InputJsonValue } });
  }
}

/** Bunny GUIDs some course lesson plays. */
export async function guidsUsedByLessons() {
  const courses = await prisma.course.findMany({ select: { courseContent: true } });
  return new Set(courses.flatMap((c) => lessonsOf(c.courseContent as unknown as Module[]).flatMap((l) => l.videoMeta?.videoId ?? [])));
}

// Deleting removes the file from Bunny, which would break every lesson
// playing it, so videos still used by a course can't be deleted.
export async function assertVideosUnused(ids: string[]) {
  const guids = new Set((await prisma.video.findMany({ where: { id: { in: ids } }, select: { videoId: true } })).map((v) => v.videoId));
  const courses = await prisma.course.findMany({ select: { courseTitle: true, courseContent: true } });
  const using = courses.filter((c) => lessonsOf(c.courseContent as unknown as Module[]).some((l) => l.videoMeta && guids.has(l.videoMeta.videoId)));
  if (using.length) {
    throw new ApiError(409, `Used by lessons in ${using.map((c) => `"${c.courseTitle}"`).join(', ')}. Replace it in those lessons first`);
  }
}

// Removes the rows, then the files in Bunny. A failed Bunny delete only
// leaves an orphaned file behind, so it doesn't fail the request.
export async function deleteVideos(ids: string[]) {
  const videos = await prisma.video.findMany({ where: { id: { in: ids } }, select: { videoId: true } });
  await prisma.video.deleteMany({ where: { id: { in: ids } } });
  await Promise.allSettled(videos.map((v) => deleteBunnyVideo(v.videoId)));
}

/** "1:05" or "1:02:03" -> seconds; NaN when malformed. */
const toSeconds = (time: string) => {
  if (!/^\d+(:\d{1,2}){1,2}$/.test(time.trim())) return NaN;
  return time
    .trim()
    .split(':')
    .reduce((total, part) => total * 60 + Number(part), 0);
};

// Our chapter markers are start times; Bunny wants start/end ranges, so
// each chapter runs until the next one (the last until the video ends).
export function toBunnyChapters(markers: ChapterMarker[], durationSeconds: number) {
  const starts = markers.map((m) => ({ title: m.label.trim(), start: toSeconds(m.time) }));
  for (const c of starts) {
    if (!c.title) throw new ApiError(400, 'Every chapter needs a title');
    if (Number.isNaN(c.start)) throw new ApiError(400, `"${c.title}": write the time as m:ss, e.g. 4:30`);
    if (c.start >= durationSeconds) throw new ApiError(400, `"${c.title}" starts after the video ends`);
  }
  const sorted = [...starts].sort((a, b) => a.start - b.start);
  if (sorted.some((c, i) => i > 0 && c.start === sorted[i - 1].start)) throw new ApiError(400, 'Two chapters start at the same time');
  return sorted.map((c, i) => ({ ...c, end: sorted[i + 1]?.start ?? durationSeconds }));
}
