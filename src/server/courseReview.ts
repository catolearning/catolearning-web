import 'server-only';
import { ApiError } from '@/api/errors';
import type { Module } from '@/features/courses/types';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';
import { withCurrentFileSettings } from './fileLibrary';
import { withCurrentVideoSettings } from './library';

// Educators write courses; admins review them (the owner's choice). A draft an educator wrote is
// edited in place (students can't see drafts), then submitted. A listed course's edits are kept
// aside in Course.pendingEdit, so students go on seeing the reviewed version until an admin applies
// them. While a course is "submitted" the educator can't change it (they can withdraw it first).

export type PendingEdit = { courseTitle: string; courseDescription: string; courseThumbnail: string; courseContent: Module[] };

export const isListed = (course: { isPublished: boolean; isComingSoon: boolean }) => course.isPublished || course.isComingSoon;

/** The pending edit as stored, or null. */
export const pendingEditOf = (value: Prisma.JsonValue | null): PendingEdit | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as unknown as PendingEdit) : null;

const lessonsOf = (content: Module[]) => content.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));

/**
 * Educators may only use approved items in collections they (or the course's other educators) can see
 * (`own`, from usableMediaIds/courseMediaIds) and the videos and PDFs the course already has (live or in
 * its pending edit). Anything else (a pending upload, an unshared collection, a typed URL) is refused,
 * even past review.
 */
export function assertEducatorMedia(next: Module[], own: { videoIds: Set<string>; fileIds: Set<string> }, ...allowedFrom: (Module[] | null | undefined)[]) {
  const allowed = allowedFrom.flatMap((c) => (c ? lessonsOf(c) : []));
  const videos = new Set([...own.videoIds, ...allowed.map((l) => l.videoMeta?.videoId).filter(Boolean)]);
  const urls = new Set(allowed.map((l) => l.lessonUrl).filter(Boolean));
  const files = new Set([...own.fileIds, ...allowed.flatMap((l) => l.attachments?.map((a) => a.documentId) ?? [])]);
  for (const lesson of lessonsOf(next)) {
    if (lesson.videoMeta?.videoId && !videos.has(lesson.videoMeta.videoId)) throw new ApiError(400, `“${lesson.lessonTitle}” uses a video that isn’t in this course`);
    if (lesson.lessonUrl && !urls.has(lesson.lessonUrl)) throw new ApiError(400, `“${lesson.lessonTitle}” links a video that isn’t in this course`);
    for (const a of lesson.attachments ?? []) if (!files.has(a.documentId)) throw new ApiError(400, `“${lesson.lessonTitle}” attaches a PDF that isn’t in this course`);
  }
}

/** The live course fields an edit writes, with the lessons' video and PDF details refreshed from the libraries. */
export async function courseFieldsFrom(edit: PendingEdit) {
  const courseContent = await withCurrentFileSettings(await withCurrentVideoSettings(edit.courseContent));
  return {
    courseTitle: edit.courseTitle,
    courseDescription: edit.courseDescription,
    courseThumbnail: edit.courseThumbnail,
    courseContent: courseContent as unknown as Prisma.InputJsonValue,
  };
}

/** Clears the review once an admin has acted on it (published, applied). */
export const reviewCleared = { review: 'none', reviewNote: '', reviewAt: null, pendingEdit: Prisma.DbNull } as const;

/**
 * Refuses lessons using an educator's upload that isn't approved yet (or was rejected), from any editor:
 * nobody may put one in a course, not even in a draft, until an admin approves it.
 */
export async function assertApprovedMedia(content: Module[]) {
  const lessons = lessonsOf(content);
  const videoIds = [...new Set(lessons.map((l) => l.videoMeta?.videoId).filter((id): id is string => Boolean(id)))];
  const fileIds = [...new Set(lessons.flatMap((l) => l.attachments?.map((a) => a.documentId) ?? []))];
  const [video, file] = await Promise.all([
    videoIds.length ? prisma.video.findFirst({ where: { videoId: { in: videoIds }, approval: { not: 'approved' } }, select: { fileName: true } }) : null,
    fileIds.length ? prisma.libraryFile.findFirst({ where: { id: { in: fileIds }, approval: { not: 'approved' } }, select: { title: true } }) : null,
  ]);
  if (video) throw new ApiError(400, `“${video.fileName}” isn’t approved yet, so it can’t be used in a lesson`);
  if (file) throw new ApiError(400, `“${file.title}” isn’t approved yet, so it can’t be used in a lesson`);
}
