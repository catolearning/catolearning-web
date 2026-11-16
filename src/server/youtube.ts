import 'server-only';
import type { YouTubeChannel, YouTubePlaylist, YouTubeVideo } from '@/features/home/types';

// The CATO Learning YouTube channel, shown on the home page. Its public feeds
// (no API key) list the latest 15 uploads, of the channel and of each playlist.
// Everything else (subscriber and video counts, the playlists, video lengths)
// is read off YouTube's pages and simply left out if YouTube changes its markup.
const CHANNEL_ID = 'UC2To9evdxRz6x-woFO2Qw0A';
const CHANNEL_URL = 'https://www.youtube.com/@CATOLearning';
const FEED = 'https://www.youtube.com/feeds/videos.xml';
const MAX_PLAYLISTS = 8;
const CACHE_MS = 60 * 60 * 1000;
// When YouTube sends back only part of it (a page timed out), try again sooner.
const PARTIAL_CACHE_MS = 5 * 60 * 1000;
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

// Exam names and economics shorthand stay in capitals when a title is re-cased.
const ACRONYMS = new Set(
  'UGC NET JRF SET PSC CUET PG UG HSST VHSE NVT NTA UPSC IES SDG ISLM IS-LM IS LM QT GST GDP GNP NNP RBI IMF WTO BOP FDI MCQ MCQS PYQ PYQS LPG NITI CRR SLR MPC IFS TFP'.split(
    ' ',
  ),
);
const MINOR = new Set('a an and as at but by for in of on or the to under vs via with'.split(' '));
// The first part of "KERALA SET ECONOMICS | THEORY OF COSTS" names the exam; it's shown apart from the topic.
const EXAM = /\b(UGC|NET|JRF|SET|PSC|CUET|HSST|VHSE|UPSC|IES)\b/i;

// Most uploads are titled in capitals ("THEORY OF COSTS"), which is hard to
// read in a list; those are re-cased ("Theory of Costs"). Mixed-case titles are left alone.
function recase(text: string) {
  const letters = text.replace(/[^\p{L}]/gu, '');
  if (!letters || letters.replace(/\p{Lu}/gu, '').length / letters.length > 0.3) return text;
  const word = (w: string, first: boolean) => {
    if (ACRONYMS.has(w.replace(/[^\p{L}-]/gu, '').toUpperCase())) return w.toUpperCase();
    const lower = w.toLowerCase();
    return !first && MINOR.has(lower) ? lower : lower.replace(/\p{L}/u, (c) => c.toUpperCase());
  };
  return text
    .split(' ')
    .map((token, i) =>
      ACRONYMS.has(token.toUpperCase())
        ? token.toUpperCase()
        : token
            .split(/([/\-–])/)
            .map((w, j) => word(w, i === 0 || j > 0))
            .join(''),
    )
    .join(' ');
}

const isExam = (part: string) => EXAM.test(part) && part.split(' ').length <= 8;

// Hashtags make titles long without telling a reader anything. "|" (or " - ")
// separates the exam from the topic, at either end; the exam is shown apart.
function splitTitle(raw: string) {
  const parts = decode(raw)
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .split(/\s*\|\s*|\s+-\s+/)
    .map((part) => recase(part.trim()))
    .filter(Boolean);
  let series: string | null = null;
  if (parts.length > 1 && isExam(parts[0])) series = parts.shift()!;
  else if (parts.length > 1 && isExam(parts[parts.length - 1])) series = parts.pop()!;
  return { title: parts.join(' · '), series };
}

function parseFeed(xml: string): YouTubeVideo[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .map(([, entry]) => ({
      id: tag(entry, 'yt:videoId'),
      ...splitTitle(tag(entry, 'title')),
      publishedAt: tag(entry, 'published'),
      views: Number(entry.match(/<media:statistics views="(\d+)"/)?.[1] ?? 0),
      isShort: /\/shorts\//.test(entry.match(/<link rel="alternate" href="([^"]+)"/)?.[1] ?? ''),
      duration: null as string | null,
    }))
    .filter((v) => /^[\w-]{11}$/.test(v.id));
}

// Video lengths from a page's thumbnails ("36:56" badges), by video id.
function parseDurations(html: string, into: Map<string, string>) {
  for (const part of html.split('"lockupViewModel":').slice(1)) {
    const id = part.match(/\/vi\/([\w-]{11})\//)?.[1];
    const length = part.match(/"thumbnailBadgeViewModel":\{"text":"(\d{1,2}(?::\d{2}){1,2})"/)?.[1];
    if (id && length && !into.has(id)) into.set(id, length);
  }
}

// "NTA UGC NET ECONOMICS" → "NTA UGC NET Economics"; the long "(HSST, …)" asides go.
const playlistTitle = (title: string) =>
  recase(
    decode(title)
      .replace(/\s*\(.*\)\s*/g, ' ')
      .trim(),
  );

async function fetchText(url: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`YouTube ${res.status}`);
  return res.text();
}

const settled = <T>(result: PromiseSettledResult<T>) => (result.status === 'fulfilled' ? result.value : null);

async function fetchPlaylist(id: string, durations: Map<string, string>): Promise<YouTubePlaylist | null> {
  const [feed, page] = await Promise.allSettled([
    fetchText(`${FEED}?playlist_id=${id}`),
    fetchText(`https://www.youtube.com/playlist?list=${id}`),
  ]);
  const xml = settled(feed);
  if (!xml) return null;
  parseDurations(settled(page) ?? '', durations);
  return { id, title: playlistTitle(tag(xml, 'title')), videos: parseFeed(xml) };
}

async function fetchChannel(): Promise<YouTubeChannel> {
  const [feed, videosPage, playlistsPage] = await Promise.allSettled([
    fetchText(`${FEED}?channel_id=${CHANNEL_ID}`),
    fetchText(`${CHANNEL_URL}/videos`),
    fetchText(`${CHANNEL_URL}/playlists`),
  ]);
  if (feed.status === 'rejected') throw feed.reason;
  const html = settled(videosPage) ?? '';
  // Lengths never change, so ones read last time fill any gap left by a failed page.
  const known = cached ? [...cached.value.videos, ...cached.value.playlists.flatMap((p) => p.videos)] : [];
  const durations = new Map<string, string>();
  parseDurations(html, durations);

  const playlistIds = [...new Set([...(settled(playlistsPage) ?? '').matchAll(/\/playlist\?list=(PL[\w-]{10,})/g)].map((m) => m[1]))].slice(
    0,
    MAX_PLAYLISTS,
  );
  const playlists = (await Promise.all(playlistIds.map((id) => fetchPlaylist(id, durations).catch(() => null)))).filter(
    (p): p is YouTubePlaylist => !!p && p.videos.length > 0,
  );

  // Only the channel feed marks Shorts, so carry that over to the playlists.
  const videos = parseFeed(feed.value);
  const shorts = new Set(videos.filter((v) => v.isShort).map((v) => v.id));
  const finish = (list: YouTubeVideo[]) =>
    list.map((v) => ({
      ...v,
      isShort: v.isShort || shorts.has(v.id),
      duration: durations.get(v.id) ?? known.find((k) => k.id === v.id)?.duration ?? null,
    }));

  return {
    url: CHANNEL_URL,
    // The site's own brand name, whatever the channel is titled on YouTube, so it's spelled one way everywhere.
    name: 'catolearning',
    subscribers: html.match(/"content":"([\d.,]+[KMB]?) subscribers"/)?.[1] ?? null,
    videoCount: html.match(/"content":"([\d,]+) videos"/)?.[1] ?? null,
    videos: finish(videos),
    playlists: playlists.map((p) => ({ ...p, videos: finish(p.videos).filter((v) => !v.isShort) })).filter((p) => p.videos.length > 0),
  };
}

// A refresh downloads about ten YouTube pages, so only one runs at a time.
let refreshing: Promise<YouTubeChannel> | null = null;

/**
 * The channel and its latest uploads, cached for an hour. Once a copy exists, visitors always get
 * it at once: an old copy is refreshed in the background (one refresh at a time), so nobody waits
 * on YouTube. Only the very first request after a restart waits (the deploy's warm-up makes it).
 */
export async function getYouTubeChannel(): Promise<YouTubeChannel> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  refreshing ??= refreshChannel().finally(() => {
    refreshing = null;
  });
  return cached ? cached.value : refreshing;
}

/** Fetches a fresh copy into the cache. On failure, the last good copy (or an empty list), retried in a minute. */
async function refreshChannel(): Promise<YouTubeChannel> {
  try {
    const value = await fetchChannel();
    const partial =
      !value.subscribers || [...value.videos, ...value.playlists.flatMap((p) => p.videos)].some((v) => !v.isShort && !v.duration);
    cached = { at: Date.now() - (partial ? CACHE_MS - PARTIAL_CACHE_MS : 0), value };
  } catch {
    // Try again in a minute rather than an hour.
    const fallback = cached?.value ?? {
      url: CHANNEL_URL,
      name: 'catolearning',
      subscribers: null,
      videoCount: null,
      videos: [],
      playlists: [],
    };
    cached = { at: Date.now() - CACHE_MS + 60_000, value: fallback };
  }
  return cached.value;
}
