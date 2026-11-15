import 'server-only';
import { createHash } from 'node:crypto';
import { ApiError } from '@/api/errors';
import type { VideoStatus } from '@/features/library/types';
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
export const BUNNY_STATUS = { created: 0, finished: 3, resolutionFinished: 4, failed: 5, uploadFailed: 6 } as const;

export const toVideoStatus = (status: number): VideoStatus =>
  status === BUNNY_STATUS.finished || status === BUNNY_STATUS.resolutionFinished
    ? 'ready'
    : status === BUNNY_STATUS.failed || status === BUNNY_STATUS.uploadFailed
      ? 'failed'
      : status === BUNNY_STATUS.created
        ? 'uploading'
        : 'processing';

export interface BunnyVideo {
  guid: string;
  title: string;
  dateUploaded: string;
  length: number;
  status: number;
  storageSize: number;
  views: number;
  averageWatchTime: number;
  totalWatchTime: number;
  collectionId: string | null;
  thumbnailFileName: string | null;
  chapters: { title: string; start: number; end: number }[] | null;
  captions: { srclang: string; label: string }[] | null;
}

export interface BunnyCollection {
  guid: string;
  name: string;
}

interface Page<T> {
  totalItems: number;
  items: T[] | null;
}

const PAGE_SIZE = 1000;

async function listAll<T>(path: string) {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const res = await bunny<Page<T>>('GET', `${path}?page=${page}&itemsPerPage=${PAGE_SIZE}`);
    all.push(...(res.items ?? []));
    if (!res.items?.length || all.length >= res.totalItems) return all;
  }
}

/** True when the Bunny keys are set; the library then mirrors Bunny. */
export const bunnyConfigured = () => Boolean(process.env.BUNNY_LIBRARY_ID && process.env.BUNNY_API_KEY);

export const listBunnyVideos = () => listAll<BunnyVideo>('/videos');

export const listBunnyCollections = () => listAll<BunnyCollection>('/collections');

/** Daily views and watch time (seconds) by date, and per country, between two days (YYYY-MM-DD). */
export interface BunnyStreamStatistics {
  viewsChart: Record<string, number>;
  watchTimeChart: Record<string, number>;
  countryViewCounts: Record<string, number>;
  countryWatchTime: Record<string, number>;
}

/**
 * A video's retention heatmap: for evenly spaced points through it (index → percent), how many of
 * its viewers were still watching, relative to the most-watched point.
 */
export const bunnyHeatmap = (guid: string) => bunny<{ heatmap?: Record<string, number> }>('GET', `/videos/${guid}/heatmap`);

export const bunnyStatistics = (from: string, to: string) =>
  bunny<BunnyStreamStatistics>('GET', `/statistics?${new URLSearchParams({ dateFrom: `${from}T00:00:00Z`, dateTo: `${to}T23:59:59Z` })}`);

export const createBunnyCollection = (name: string) => bunny<BunnyCollection>('POST', '/collections', { name });

export const renameBunnyCollection = (guid: string, name: string) => bunny<void>('POST', `/collections/${guid}`, { name });

export const deleteBunnyCollection = (guid: string) => bunny<void>('DELETE', `/collections/${guid}`);

export const createBunnyVideo = (title: string, collectionId?: string) => bunny<BunnyVideo>('POST', '/videos', { title, collectionId });

/** Title and/or collection ('' takes it out of its collection). */
export const updateBunnyVideo = (guid: string, patch: { title?: string; collectionId?: string }) =>
  bunny<void>('POST', `/videos/${guid}`, patch);

export const getBunnyVideo = (guid: string) => bunny<BunnyVideo>('GET', `/videos/${guid}`);

export const deleteBunnyVideo = (guid: string) => bunny<void>('DELETE', `/videos/${guid}`);

/** Chapters show on the player's timeline. Times are whole seconds; the list replaces all chapters. */
export const setBunnyChapters = (guid: string, chapters: { title: string; start: number; end: number }[]) =>
  bunny<void>('POST', `/videos/${guid}`, { chapters });

/** Makes one of Bunny's five generated frames (1–5) the video's thumbnail. */
export const setBunnyThumbnail = (guid: string, frame: number) =>
  bunny<void>('POST', `/videos/${guid}/thumbnail?thumbnailUrl=thumbnail_${frame}.jpg`);

/** Adds (or replaces) the caption track for a language. The file is WebVTT or SRT text. */
export const addBunnyCaption = (guid: string, srclang: string, label: string, file: string) =>
  bunny<void>('POST', `/videos/${guid}/captions/${srclang}`, { label, captionsFile: Buffer.from(file).toString('base64') });

export const deleteBunnyCaption = (guid: string, srclang: string) => bunny<void>('DELETE', `/videos/${guid}/captions/${srclang}`);

export const getBunnyStatistics = (guid: string, dateFrom: Date) =>
  bunny<{ viewsChart: Record<string, number> }>('GET', `/statistics?videoGuid=${guid}&dateFrom=${dateFrom.toISOString()}&hourly=false`);

/** Credentials the browser needs for a direct TUS upload into Bunny. */
export function tusUploadCredentials(guid: string, expiresInSeconds = 60 * 60) {
  const { libraryId, apiKey } = config();
  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return { libraryId, videoId: guid, expires, signature: sha256(`${libraryId}${apiKey}${expires}${guid}`) };
}

// How long a player link works. Bunny checks the token when the player
// loads, so a lesson keeps playing past it; a copied link stops working
// soon after. Clients refetch links more often than this (LINK_REFRESH_MS).
const PLAYBACK_LINK_MINUTES = 10;

/**
 * Token-signed embed URL (Bunny embed view token authentication). Always
 * signed: an unsigned link would play for anyone it's shared with. Without
 * BUNNY_TOKEN_KEY it throws, so lessons fail closed instead of going public.
 */
export function embedUrl(guid: string) {
  const tokenKey = process.env.BUNNY_TOKEN_KEY;
  if (!tokenKey) throw new ApiError(503, 'Bunny token authentication is not configured');
  const expires = Math.floor(Date.now() / 1000) + PLAYBACK_LINK_MINUTES * 60;
  return `${bunnyEmbedUrl(guid)}?token=${sha256(`${tokenKey}${guid}${expires}`)}&expires=${expires}`;
}
