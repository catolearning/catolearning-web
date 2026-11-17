import 'server-only';
import { ApiError } from '@/api/errors';
import type { Lesson, LessonAttachment, Module } from '@/features/courses/types';
import type { Prisma } from '@/generated/prisma/client';
import { saveDocument } from './bunnyStorage';
import { prisma } from './db';

// The File Library is the source of truth for lesson PDFs. Lessons keep a
// copy (title, size) in `attachments`, refreshed from the library whenever a
// course is saved or a file is renamed, like videos and their videoMeta.

type FileRow = Prisma.LibraryFileGetPayload<object>;

/** Uploads one PDF into a collection: the bytes go to Bunny Storage, the row (title from the file name) stays here. */
export async function addPdfToCollection(collectionId: string, file: File, by?: { uploadedById: string; approval: 'pending' | 'approved' }) {
  const { documentId, sizeBytes } = await saveDocument(Buffer.from(await file.arrayBuffer()));
  // New uploads go to the end of the collection, like videos.
  const last = await prisma.libraryFile.aggregate({ where: { collectionId }, _max: { position: true } });
  return prisma.libraryFile.create({
    data: {
      id: documentId,
      title: file.name.replace(/\.pdf$/i, '').trim() || 'Document',
      fileName: file.name,
      sizeBytes,
      position: (last._max.position ?? -1) + 1,
      collectionId,
      // An educator's upload: theirs, and pending until an admin approves it unless approval is off for them.
      ...by,
    },
  });
}

const attachmentOf = (row: FileRow): LessonAttachment => ({ documentId: row.id, title: row.title, sizeBytes: row.sizeBytes });

const mapLessons = (content: Module[], fn: (lesson: Lesson) => Lesson): Module[] =>
  content.map((mod) => ({
    ...mod,
    moduleContent: mod.moduleContent.map((sub) => ({ ...sub, submoduleContent: sub.submoduleContent.map(fn) })),
  }));

const lessonsOf = (content: Module[]) => content.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));

/** On course save: every attached file must be in the library, and copies take its current title and size. */
export async function withCurrentFileSettings(content: Module[]): Promise<Module[]> {
  const ids = [...new Set(lessonsOf(content).flatMap((l) => l.attachments?.map((a) => a.documentId) ?? []))];
  if (!ids.length) return content;
  const rows = await prisma.libraryFile.findMany({ where: { id: { in: ids } } });
  if (rows.length !== ids.length) throw new ApiError(400, 'A lesson uses a document that is no longer in the File Library. Remove it from the lesson.');
  const byId = new Map(rows.map((r) => [r.id, attachmentOf(r)]));
  return mapLessons(content, (l) => (l.attachments ? { ...l, attachments: l.attachments.map((a) => byId.get(a.documentId)!) } : l));
}

/** After a file is renamed, updates the lessons showing it. */
export async function refreshLessonsUsingFile(file: FileRow) {
  const courses = await prisma.course.findMany({ select: { id: true, courseContent: true } });
  for (const course of courses) {
    const content = course.courseContent as unknown as Module[];
    if (!lessonsOf(content).some((l) => l.attachments?.some((a) => a.documentId === file.id))) continue;
    const updated = mapLessons(content, (l) =>
      l.attachments ? { ...l, attachments: l.attachments.map((a) => (a.documentId === file.id ? attachmentOf(file) : a)) } : l,
    );
    await prisma.course.update({ where: { id: course.id }, data: { courseContent: updated as unknown as Prisma.InputJsonValue } });
  }
}

/** How many lessons use each file, for the library's "Used in" column. */
export async function fileUsage() {
  const courses = await prisma.course.findMany({ select: { courseContent: true } });
  const counts = new Map<string, number>();
  for (const c of courses)
    for (const l of lessonsOf(c.courseContent as unknown as Module[])) for (const a of l.attachments ?? []) counts.set(a.documentId, (counts.get(a.documentId) ?? 0) + 1);
  return counts;
}

// Deleting removes the file from Bunny, which would leave lessons showing a
// broken document, so files still attached to a lesson can't be deleted.
export async function assertFileUnused(id: string) {
  await assertFilesUnused([id]);
}

export async function assertFilesUnused(ids: string[]) {
  if (!ids.length) return;
  const wanted = new Set(ids);
  const courses = await prisma.course.findMany({ select: { courseTitle: true, courseContent: true } });
  const using = courses.filter((c) => lessonsOf(c.courseContent as unknown as Module[]).some((l) => l.attachments?.some((a) => wanted.has(a.documentId))));
  if (!using.length) return;
  const what = ids.length === 1 ? 'it' : 'its files';
  throw new ApiError(409, `Lessons in ${using.map((c) => `"${c.courseTitle}"`).join(', ')} use ${ids.length === 1 ? 'it' : 'some of its files'}. Remove ${what} from those lessons first`);
}
