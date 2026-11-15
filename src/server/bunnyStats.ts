import 'server-only';
import type { BunnyAccountStats, BunnyRange, BunnyStreamStats, Series } from '@/features/system/types';
import { bunnyConfigured, bunnyStatistics, listBunnyVideos } from './bunny';
import { istDay } from './campaigns';

// bunny.net numbers for the admin Bunny page. Video viewing comes from Bunny Stream with the
// library key the site already has; the account's balance, bill, bandwidth and storage need the
// account API key (BUNNY_ACCOUNT_API_KEY). Each is cached a few minutes, so opening the page
// doesn't call Bunny every time.

const DAYS: Record<BunnyRange, number> = { '7d': 7, '30d': 30, '90d': 90 };
const CACHE_MS = 5 * 60_000;
const DAY_MS = 86_400_000;

const cached = <T>() => new Map<string, { at: number; value: T }>();
const streamCache = cached<BunnyStreamStats>();
const accountCache = cached<BunnyAccountStats>();

const rangeDays = (range: BunnyRange) => {
  const to = istDay(new Date());
  const from = istDay(new Date(Date.now() - (DAYS[range] - 1) * DAY_MS));
  return { from, to };
};

/** Bunny's { "2026-11-15T00:00:00Z": n } charts as points, oldest first. */
const chart = (data: Record<string, number> | undefined): Series =>
  Object.entries(data ?? {})
    .map(([day, n]) => [Math.floor(Date.parse(day) / 1000), Number(n) || 0] as [number, number])
    .filter(([t]) => Number.isFinite(t))
    .sort((a, b) => a[0] - b[0]);

const message = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

export async function bunnyStreamStats(range: BunnyRange): Promise<BunnyStreamStats> {
  const empty: BunnyStreamStats = {
    configured: bunnyConfigured(),
    error: null,
    range,
    views: [],
    watchSeconds: [],
    totalViews: 0,
    totalWatchSeconds: 0,
    countries: [],
    topVideos: [],
    library: { videos: 0, storageBytes: 0, hoursOfVideo: 0 },
  };
  if (!empty.configured) return empty;
  const hit = streamCache.get(range);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  try {
    const { from, to } = rangeDays(range);
    const [stats, videos] = await Promise.all([bunnyStatistics(from, to), listBunnyVideos()]);
    const views = chart(stats.viewsChart);
    const watchSeconds = chart(stats.watchTimeChart);
    const value: BunnyStreamStats = {
      ...empty,
      views,
      watchSeconds,
      totalViews: views.reduce((s, [, v]) => s + v, 0),
      totalWatchSeconds: watchSeconds.reduce((s, [, v]) => s + v, 0),
      countries: Object.entries(stats.countryViewCounts ?? {})
        .map(([code, n]) => ({ code, views: Number(n) || 0, watchSeconds: Number(stats.countryWatchTime?.[code]) || 0 }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10),
      topVideos: videos
        .filter((v) => v.views > 0)
        .sort((a, b) => b.views - a.views)
        .slice(0, 10)
        .map((v) => ({ guid: v.guid, title: v.title, views: v.views, lengthSeconds: v.length })),
      library: {
        videos: videos.length,
        storageBytes: videos.reduce((s, v) => s + (v.storageSize || 0), 0),
        hoursOfVideo: Math.round((videos.reduce((s, v) => s + (v.length || 0), 0) / 3600) * 10) / 10,
      },
    };
    streamCache.set(range, { at: Date.now(), value });
    return value;
  } catch (error) {
    return { ...empty, error: message(error, 'Couldn’t load Bunny Stream’s statistics') };
  }
}

// ---- The bunny.net account ------------------------------------------------------------

async function account<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.bunny.net${path}`, {
    headers: { AccessKey: process.env.BUNNY_ACCOUNT_API_KEY ?? '', Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) throw new Error('bunny.net refused the account API key. Copy it again from Account settings → API key.');
  if (!res.ok) throw new Error(`bunny.net answered ${res.status}`);
  return res.json() as Promise<T>;
}

type Billing = { Balance?: number; ThisMonthCharges?: number };
type Statistics = { TotalBandwidthUsed?: number; BandwidthUsedChart?: Record<string, number>; CacheHitRate?: number };
type StorageZone = { Name?: string; StorageUsed?: number; FilesStored?: number; Deleted?: boolean };

export async function bunnyAccountStats(range: BunnyRange): Promise<BunnyAccountStats> {
  const empty: BunnyAccountStats = {
    configured: Boolean(process.env.BUNNY_ACCOUNT_API_KEY),
    error: null,
    range,
    balance: null,
    thisMonthCharges: null,
    bandwidth: [],
    totalBandwidthBytes: 0,
    cacheHitRate: null,
    storage: null,
  };
  if (!empty.configured) return empty;
  const hit = accountCache.get(range);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  try {
    const { from, to } = rangeDays(range);
    const [billing, stats, zones] = await Promise.all([
      account<Billing>('/billing'),
      account<Statistics>(`/statistics?${new URLSearchParams({ dateFrom: from, dateTo: to })}`),
      account<StorageZone[] | { Items?: StorageZone[] }>('/storagezone'),
    ]);
    const zoneList = Array.isArray(zones) ? zones : (zones.Items ?? []);
    const wanted = process.env.BUNNY_STORAGE_ZONE;
    const zone = zoneList.find((z) => !z.Deleted && (!wanted || z.Name === wanted)) ?? null;
    const value: BunnyAccountStats = {
      ...empty,
      balance: typeof billing.Balance === 'number' ? billing.Balance : null,
      thisMonthCharges: typeof billing.ThisMonthCharges === 'number' ? billing.ThisMonthCharges : null,
      bandwidth: chart(stats.BandwidthUsedChart),
      totalBandwidthBytes: stats.TotalBandwidthUsed ?? 0,
      cacheHitRate: typeof stats.CacheHitRate === 'number' ? Math.round(stats.CacheHitRate * 10) / 10 : null,
      storage: zone ? { name: zone.Name ?? '', bytes: zone.StorageUsed ?? 0, files: zone.FilesStored ?? 0 } : null,
    };
    accountCache.set(range, { at: Date.now(), value });
    return value;
  } catch (error) {
    return { ...empty, error: message(error, 'Couldn’t load the bunny.net account') };
  }
}
