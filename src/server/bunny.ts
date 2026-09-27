import 'server-only';
import { createHash } from 'node:crypto';
import { ApiError } from '@/api/errors';
import { bunnyEmbedUrl } from '@/features/library/lib/bunny';

// Bunny Stream API client. The API key and token-signing key only ever live
// here, on the server.

const API = 'https://video.bunnycdn.com';

function config() {
  const libraryId = process.env.BUNNY_LIBRARY_ID;
  const apiKey = process.env.BUNNY_API_KEY;
  if (!libraryId || !apiKey) throw new ApiError(503, 'Bunny Stream is not configured');
  return { libraryId, apiKey };
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

async function bunny<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { libraryId, apiKey } = config();
  const res = await fetch(`${API}/library/${libraryId}${path}`, {
    method,
    headers: { AccessKey: apiKey, Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(502, `Bunny Stream request failed (${res.status})`);
  return res.status === 204 ? (undefined as T) : res.json();
}

/** Bunny's encoding status codes. */
export const BUNNY_STATUS = { finished: 3, resolutionFinished: 4, failed: 5, uploadFailed: 6 } as const;

export interface BunnyVideo {
  guid: string;
  title: string;
  length: number;
  status: number;
  storageSize: number;
  views: number;
  averageWatchTime: number;
  totalWatchTime: number;
}

export const createBunnyVideo = (title: string) => bunny<BunnyVideo>('POST', '/videos', { title });

export const getBunnyVideo = (guid: string) => bunny<BunnyVideo>('GET', `/videos/${guid}`);

export const deleteBunnyVideo = (guid: string) => bunny<void>('DELETE', `/videos/${guid}`);

export const getBunnyStatistics = (guid: string, dateFrom: Date) =>
  bunny<{ viewsChart: Record<string, number> }>('GET', `/statistics?videoGuid=${guid}&dateFrom=${dateFrom.toISOString()}&hourly=false`);

/** Credentials the browser needs for a direct TUS upload into Bunny. */
export function tusUploadCredentials(guid: string, expiresInSeconds = 60 * 60) {
  const { libraryId, apiKey } = config();
  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return { libraryId, videoId: guid, expires, signature: sha256(`${libraryId}${apiKey}${expires}${guid}`) };
}

/** Embed URL, token-signed when signed playback is on (Bunny token authentication). */
export function embedUrl(guid: string, signed: { enabled: boolean; expiresInMinutes: number }) {
  if (!signed.enabled) return bunnyEmbedUrl(guid);
  const tokenKey = process.env.BUNNY_TOKEN_KEY;
  if (!tokenKey) throw new ApiError(503, 'Bunny token authentication is not configured');
  const expires = Math.floor(Date.now() / 1000) + signed.expiresInMinutes * 60;
  return `${bunnyEmbedUrl(guid)}?token=${sha256(`${tokenKey}${guid}${expires}`)}&expires=${expires}`;
}
