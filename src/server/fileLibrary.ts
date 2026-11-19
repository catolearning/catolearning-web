import 'server-only';
import { ApiError } from '@/api/errors';
import { saveDocument } from './bunnyStorage';
import { prisma } from './db';
import { materialDocumentIds } from './studyMaterials';

// The File Library holds the PDFs study materials are made of. A material stores only their ids
// and reads titles and sizes from here, so renaming a file needs nothing else.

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

// Which study materials use each file, by id: the library's "Used in" count, and what stops a delete.
async function materialUses() {
  const rows = await prisma.studyMaterial.findMany({ select: { title: true, content: true } });
  return rows.map((m) => ({ title: m.title, ids: new Set(materialDocumentIds(m)) }));
}

/** How many study materials use each file, for the library's "Used in" column. */
export async function fileUsage() {
  const counts = new Map<string, number>();
  for (const m of await materialUses()) for (const id of m.ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

// Deleting removes the file from Bunny, which would leave a study material showing a broken PDF,
// so files in a study material can't be deleted.
export async function assertFileUnused(id: string) {
  await assertFilesUnused([id]);
}

export async function assertFilesUnused(ids: string[]) {
  if (!ids.length) return;
  const using = (await materialUses()).filter((m) => ids.some((id) => m.ids.has(id)));
  if (!using.length) return;
  throw new ApiError(
    409,
    `The study material${using.length === 1 ? '' : 's'} ${using.map((m) => `"${m.title}"`).join(', ')} use${using.length === 1 ? 's' : ''} ${ids.length === 1 ? 'it' : 'some of its files'}. Remove ${ids.length === 1 ? 'it' : 'them'} there first`
  );
}
