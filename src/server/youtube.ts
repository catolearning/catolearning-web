import 'server-only';
import type { YouTubeChannel, YouTubeVideo } from '@/features/home/types';

// The CATO Learning YouTube channel, shown on the home page. Its public feed
// (no API key) lists the latest 15 uploads; subscriber and video counts are
// read off the channel page and simply left out if YouTube changes its markup.
const CHANNEL_ID = 'UC2To9evdxRz6x-woFO2Qw0A';
const CHANNEL_URL = 'https://www.youtube.com/@CATOLearning';
const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const CACHE_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 5000;

let cached: { at: number; value: YouTubeChannel } | null = null;

const decode = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '';

// Hashtags make titles long without telling a reader anything.
const cleanTitle = (title: string) => decode(title).replace(/(\s+#[\p{L}\p{N}_]+)+\s*$/u, '').trim();

function parseFeed(xml: string): YouTubeVideo[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .map(([, entry]) => ({
      id: tag(entry, 'yt:videoId'),
      title: cleanTitle(tag(entry, 'title')),
      publishedAt: tag(entry, 'published'),
      views: Number(entry.match(/<media:statistics views="(\d+)"/)?.[1] ?? 0),
      isShort: /\/shorts\//.test(entry.match(/<link rel="alternate" href="([^"]+)"/)?.[1] ?? ''),
    }))
    .filter((v) => /^[\w-]{11}$/.test(v.id));
}

async function fetchText(url: string) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
  if (!res.ok) throw new Error(`YouTube ${res.status}`);
  return res.text();
}

async function fetchChannel(): Promise<YouTubeChannel> {
  const [feed, page] = await Promise.allSettled([fetchText(FEED_URL), fetchText(CHANNEL_URL)]);
  if (feed.status === 'rejected') throw feed.reason;
  const html = page.status === 'fulfilled' ? page.value : '';
  return {
    url: CHANNEL_URL,
    name: decode(tag(feed.value, 'title')) || 'CATO Learning',
    subscribers: html.match(/"content":"([\d.,]+[KMB]?) subscribers"/)?.[1] ?? null,
    videoCount: html.match(/"content":"([\d,]+) videos"/)?.[1] ?? null,
    videos: parseFeed(feed.value),
  };
}

/** The channel and its latest uploads, cached for an hour. On failure, the last good copy (or an empty list). */
export async function getYouTubeChannel(): Promise<YouTubeChannel> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  try {
    cached = { at: Date.now(), value: await fetchChannel() };
  } catch {
    // Try again in a minute rather than an hour.
    const fallback = cached?.value ?? { url: CHANNEL_URL, name: 'CATO Learning', subscribers: null, videoCount: null, videos: [] };
    cached = { at: Date.now() - CACHE_MS + 60_000, value: fallback };
  }
  return cached.value;
}
