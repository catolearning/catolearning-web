import 'server-only';

// Server-paged admin lists (Payments, Students, Enrollments, Messages, Logs, Activity): what page, how
// big, and the search words, read from the request the same way everywhere. Lists called without
// `page` (pickers, other screens) still get every row.

const SIZES = [25, 50, 100];

export interface PageRequest {
  page: number;
  size: number;
  skip: number;
  /** Every typed word must match somewhere in the row (like the browser search). */
  words: string[];
  /** A filter's value from the address, or "" for none. */
  get: (name: string) => string;
}

/** The page asked for, or null when the caller wants every row. */
export function pageRequest(req: Request): PageRequest | null {
  const params = new URL(req.url).searchParams;
  if (!params.has('page')) return null;
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const size = SIZES.includes(Number(params.get('size'))) ? Number(params.get('size')) : 50;
  const words = (params.get('q') ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
  return { page, size, skip: (page - 1) * size, words, get: (name) => params.get(name)?.trim() ?? '' };
}

/** The "When" filter (last 1/7/30/90/365 days) as a date to compare with, or undefined. */
export function since(days: string) {
  const n = Number(days);
  return n > 0 ? new Date(Date.now() - n * 86_400_000) : undefined;
}
