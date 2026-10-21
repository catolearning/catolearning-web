import 'server-only';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '@/api/errors';

// Admin-uploaded images (course thumbnails, people's photos), kept on disk
// next to the database: UPLOAD_DIR, or ./uploads locally. Files added after
// a build can't be served from public/, so /api/uploads/[name] serves them.

const MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_URL_PREFIX = '/api/uploads/';

const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || 'uploads');

// Types are read from the file's first bytes, not the browser's claim. No
// SVG: it can carry scripts.
const TYPES = [
  { ext: 'jpg', mime: 'image/jpeg', matches: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', mime: 'image/png', matches: (b: Buffer) => b.subarray(0, 4).toString('hex') === '89504e47' },
  { ext: 'gif', mime: 'image/gif', matches: (b: Buffer) => b.subarray(0, 4).toString('latin1') === 'GIF8' },
  { ext: 'webp', mime: 'image/webp', matches: (b: Buffer) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];

const NAME_PATTERN = /^[a-f0-9]{32}\.(jpg|png|gif|webp)$/;

export async function saveImage(file: File) {
  if (file.size > MAX_BYTES) throw new ApiError(413, 'Images can be at most 5 MB');
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = TYPES.find((t) => t.matches(bytes));
  if (!type) throw new ApiError(415, 'Upload a JPEG, PNG, WebP or GIF image');
  const name = `${randomBytes(16).toString('hex')}.${type.ext}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), bytes);
  return { url: `${UPLOAD_URL_PREFIX}${name}` };
}

export async function readImage(name: string) {
  // The pattern also rules out path traversal (no slashes or dots beyond the extension).
  if (!NAME_PATTERN.test(name)) throw new ApiError(404, 'Not found');
  const bytes = await readFile(path.join(uploadDir(), name)).catch(() => {
    throw new ApiError(404, 'Not found');
  });
  const mime = TYPES.find((t) => name.endsWith(`.${t.ext}`))!.mime;
  return { bytes, mime };
}
