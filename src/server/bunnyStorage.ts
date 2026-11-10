import 'server-only';
import { randomBytes } from 'node:crypto';
import { ApiError } from '@/api/errors';

// Lesson documents (PDF notes and slides) live in a private Bunny Storage
// zone, never on this server's disk. Uploads pass through to Bunny, and the
// viewer reads them back through /api/courses/[id]/lessons/[lessonId]/documents
// (admins preview through /api/files/[id]/content),
// which checks access every time, so no Bunny URL ever reaches a browser.

export const MAX_DOCUMENT_BYTES = 50 * 1024 * 1024;
const FOLDER = 'lesson-documents';

function config() {
  const zone = process.env.BUNNY_STORAGE_ZONE;
  const password = process.env.BUNNY_STORAGE_PASSWORD;
  if (!zone || !password) throw new ApiError(503, 'Bunny Storage is not configured');
  // The zone's primary region: storage.bunnycdn.com (Falkenstein), sg., ny., la., syd. ...
  // A full URL also works, e.g. a local stand-in for testing.
  const host = process.env.BUNNY_STORAGE_HOST || 'storage.bunnycdn.com';
  return { zone, password, base: host.includes('://') ? host.replace(/\/$/, '') : `https://${host}` };
}

const fileUrl = (documentId: string) => {
  const { zone, base } = config();
  return `${base}/${zone}/${FOLDER}/${documentId}.pdf`;
};

export const isDocumentId = (value: string) => /^[a-f0-9]{32}$/.test(value);

/** Stores a PDF on Bunny and returns its id. Checks the bytes are a PDF, whatever the browser claimed. */
export async function saveDocument(bytes: Buffer) {
  if (bytes.length > MAX_DOCUMENT_BYTES) throw new ApiError(413, 'Documents can be at most 50 MB');
  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ApiError(415, 'Upload a PDF. Save slides as PDF from PowerPoint first.');
  const documentId = randomBytes(16).toString('hex');
  const { password } = config();
  const res = await fetch(fileUrl(documentId), {
    method: 'PUT',
    headers: { AccessKey: password, 'Content-Type': 'application/octet-stream' },
    body: new Uint8Array(bytes),
  });
  if (res.status !== 201) throw new ApiError(502, `Bunny Storage upload failed (${res.status})`);
  return { documentId, sizeBytes: bytes.length };
}

/** Removes a file from Bunny. A missing file counts as removed. */
export async function deleteDocument(documentId: string) {
  if (!isDocumentId(documentId)) return;
  const { password } = config();
  const res = await fetch(fileUrl(documentId), { method: 'DELETE', headers: { AccessKey: password } });
  if (!res.ok && res.status !== 404) throw new ApiError(502, `Bunny Storage delete failed (${res.status})`);
}

export async function readDocument(documentId: string) {
  if (!isDocumentId(documentId)) throw new ApiError(404, 'Not found');
  const { password } = config();
  const res = await fetch(fileUrl(documentId), { headers: { AccessKey: password } });
  if (res.status === 404) throw new ApiError(404, 'Not found');
  if (!res.ok || !res.body) throw new ApiError(502, `Bunny Storage request failed (${res.status})`);
  return res;
}
