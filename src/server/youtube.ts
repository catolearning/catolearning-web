import 'server-only';
import { ApiError } from '@/api/errors';

const TIMEOUT_MS = 5000;

/**
 * Checks with YouTube (its public oEmbed address, no key) that a video exists and may be shown on other
 * sites, and returns the title to show: the admin's own, or YouTube's without its hashtags and trailing "|".
 */
export async function checkYouTubeVideo(videoId: string, title: string): Promise<string> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
  let res: Response;
  try {
    res = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(503, "YouTube didn't answer, so the video couldn't be checked. Try again in a minute.");
  }
  // 400/404: no such video. 401/403: private, or embedding is switched off.
  if (res.status === 401 || res.status === 403) {
    throw new ApiError(400, 'This video is private or can’t be shown on other sites. Change that in YouTube Studio, or choose another.');
  }
  if (res.status === 400 || res.status === 404) throw new ApiError(400, 'YouTube has no video at this link. Check it and paste it again.');
  if (!res.ok) throw new ApiError(503, "YouTube couldn't check the video just now. Try again in a minute.");
  if (title) return title;
  const data = (await res.json().catch(() => null)) as { title?: unknown } | null;
  const found = typeof data?.title === 'string' ? data.title.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/\s+/g, ' ').replace(/[\s|]+$/, '').trim() : '';
  return (found || 'Free lesson').slice(0, 120);
}
