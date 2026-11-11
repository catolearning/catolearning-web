import 'server-only';

// Data every visitor's browser asks for (the course list, a course page,
// testimonials, the published mock tests, the homepage numbers), kept in
// memory so a shared link opened by hundreds of people at once costs about
// one query. Only database rows go in here, never per-caller output: routes
// still build signed playback links and check who may watch per request.
// Any successful admin write clears it (route() in guard.ts), and so does a
// student's rating; everything else (enrollment counts) shows within a minute.

const TTL_MS = 60_000;
// Keys include ids from the URL, so junk ids can't grow the map without bound.
const MAX_ENTRIES = 500;
const entries = new Map<string, { at: number; value: Promise<unknown> }>();

/** `load()`'s result, shared for a minute. Shared object: never mutate it. */
export function cachedPublic<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = entries.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Promise<T>;
  if (entries.size >= MAX_ENTRIES) entries.clear();
  const value = load();
  entries.set(key, { at: Date.now(), value });
  value.catch(() => entries.delete(key));
  return value;
}

export function forgetPublicCaches() {
  entries.clear();
}
