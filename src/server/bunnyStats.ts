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

export async function account<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.bunny.net${path}`, {
    headers: { AccessKey: process.env.BUNNY_ACCOUNT_API_KEY ?? '', Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) throw new Error('bunny.net refused the account API key. Copy it again from Account settings → API key.');
  if (!res.ok) throw new Error(`bunny.net answered ${res.status}`);
  return res.json() as Promise<T>;
}

type Billing = {
  Balance?: number;
  ThisMonthCharges?: number;
  AutomaticRechargeEnabled?: boolean;
  AutomaticRechargeTreshold?: number;
  AutomaticPaymentAmount?: number;
  BillingRecords?: { Amount: number; Timestamp: string; Type: number }[];
} & Record<string, unknown>;
type Statistics = {
  TotalBandwidthUsed?: number;
  BandwidthUsedChart?: Record<string, number>;
  CacheHitRate?: number;
  GeoTrafficDistribution?: Record<string, number>;
  UserBalanceHistoryChart?: Record<string, number>;
};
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
    chargesByKind: [],
    months: [],
    payments: [],
    autoRecharge: { enabled: false, threshold: 0, amount: 0 },
    dailySpend: null,
    daysLeft: null,
    lowBalance: false,
    regions: [],
    locations: [],
  };
  if (!empty.configured) return empty;
  const hit = accountCache.get(range);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  try {
    const { from, to } = rangeDays(range);
    const [billing, stats, zones, history] = await Promise.all([
      account<Billing>('/billing'),
      account<Statistics>(`/statistics?${new URLSearchParams({ dateFrom: from, dateTo: to })}`),
      account<StorageZone[] | { Items?: StorageZone[] }>('/storagezone'),
      balanceHistory(),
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
      chargesByKind: CHARGE_KINDS.map(([key, label]) => ({ label, amount: Number(billing[key]) || 0 }))
        .filter((c) => c.amount >= 0.005)
        .sort((a, b) => b.amount - a.amount),
      months: [
        { month: istDay(new Date()).slice(0, 7), usage: round2(billing.ThisMonthCharges ?? 0), estimated: false },
        ...history.months.filter((m) => m.month !== istDay(new Date()).slice(0, 7)),
      ],
      payments: (billing.BillingRecords ?? [])
        .filter((r) => PAYMENT_METHOD[r.Type] && r.Amount > 0)
        .map((r) => ({ day: istDay(new Date(`${r.Timestamp}Z`)), amount: r.Amount, method: PAYMENT_METHOD[r.Type] }))
        .sort((a, b) => b.day.localeCompare(a.day)),
      autoRecharge: {
        enabled: Boolean(billing.AutomaticRechargeEnabled),
        threshold: billing.AutomaticRechargeTreshold ?? 0,
        amount: billing.AutomaticPaymentAmount ?? 0,
      },
      dailySpend: history.dailySpend,
      daysLeft: history.dailySpend && billing.Balance != null ? Math.floor(billing.Balance / history.dailySpend) : null,
      regions: byRegion(stats.GeoTrafficDistribution),
      locations: Object.entries(stats.GeoTrafficDistribution ?? {})
        .map(([name, bytes]) => ({ name: name.split(': ')[1] ?? name, bytes: Number(bytes) || 0 }))
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 6),
    };
    // Months before the first top-up (Bunny still reports a balance for them) aren't shown, unless they used credit.
    const firstPaid = value.payments.at(-1)?.day.slice(0, 7);
    value.months = value.months.filter((m) => !m.estimated || m.usage > 0 || (firstPaid != null && m.month >= firstPaid));
    value.lowBalance = isLow(value);
    accountCache.set(range, { at: Date.now(), value });
    return value;
  } catch (error) {
    return { ...empty, error: message(error, 'Couldn’t load the bunny.net account') };
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// This month's charges, by the billing fields that cost anything for a site like this one.
const CHARGE_KINDS: [string, string][] = [
  ['MonthlyChargesStorage', 'Storage'],
  ['MonthlyChargesASIATraffic', 'Bandwidth: Asia'],
  ['MonthlyChargesEUTraffic', 'Bandwidth: Europe'],
  ['MonthlyChargesUSTraffic', 'Bandwidth: North America'],
  ['MonthlyChargesSATraffic', 'Bandwidth: South America'],
  ['MonthlyChargesAFTraffic', 'Bandwidth: Africa'],
  ['MonthlyChargesPremiumEncoding', 'Premium encoding'],
  ['MonthlyChargesTranscribe', 'Captions (transcription)'],
  ['MonthlyChargesDrm', 'DRM'],
  ['MonthlyChargesExtraVideoLibraries', 'Extra video libraries'],
  ['MonthlyChargesTaxes', 'Taxes'],
];

// Billing record types that are money paid in.
const PAYMENT_METHOD: Record<number, string> = { 0: 'PayPal', 1: 'Bitcoin', 2: 'Card', 6: 'Bank transfer' };

const REGION_NAME: Record<string, string> = { Asia: 'Asia', EU: 'Europe', NA: 'North America', SA: 'South America', AF: 'Africa', OC: 'Oceania' };
function byRegion(geo: Record<string, number> | undefined) {
  const totals = new Map<string, number>();
  for (const [name, bytes] of Object.entries(geo ?? {})) {
    const prefix = name.split(':')[0].trim();
    const region = REGION_NAME[prefix] ?? prefix;
    totals.set(region, (totals.get(region) ?? 0) + (Number(bytes) || 0));
  }
  return [...totals.entries()].map(([region, bytes]) => ({ region, bytes })).sort((a, b) => b.bytes - a.bytes);
}

/** Low: no auto-recharge, and under $3 or under three weeks left at the last month's rate. */
const isLow = (a: BunnyAccountStats) =>
  !a.autoRecharge.enabled && a.balance != null && (a.balance < 3 || (a.daysLeft != null && a.daysLeft < 21));

// ---- Usage history (from the daily balance) -----------------------------------------------

let historyCache: { at: number; value: { months: { month: string; usage: number; estimated: boolean }[]; dailySpend: number | null } } | null = null;
const HISTORY_CACHE_MS = 60 * 60_000;

/** What a balance chart says was spent: every drop from one day to the next (top-ups are rises). */
const spentIn = (chart: Record<string, number> | undefined) => {
  const points = Object.entries(chart ?? {}).sort((a, b) => a[0].localeCompare(b[0])).map(([, v]) => Number(v));
  let spent = 0;
  for (let i = 1; i < points.length; i++) if (points[i] < points[i - 1]) spent += points[i - 1] - points[i];
  return { spent, days: Math.max(0, points.length - 1) };
};

/** The last five finished months' usage, and the average daily spend over the last 30 days. */
async function balanceHistory() {
  if (historyCache && Date.now() - historyCache.at < HISTORY_CACHE_MS) return historyCache.value;
  const [y, m] = istDay(new Date()).split('-').map(Number);
  const months = Array.from({ length: 5 }, (_, i) => {
    const start = new Date(Date.UTC(y, m - 2 - i, 1));
    const end = new Date(Date.UTC(y, m - 1 - i, 1) - DAY_MS);
    return { month: start.toISOString().slice(0, 7), from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
  });
  const charts = await Promise.all(
    months.map((p) =>
      account<Statistics>(`/statistics?${new URLSearchParams({ dateFrom: p.from, dateTo: p.to })}`).then(
        (s) => s.UserBalanceHistoryChart,
        () => undefined
      )
    )
  );
  const last30 = await account<Statistics>(
    `/statistics?${new URLSearchParams({ dateFrom: istDay(new Date(Date.now() - 30 * DAY_MS)), dateTo: istDay(new Date()) })}`
  ).catch(() => null);
  const recent = spentIn(last30?.UserBalanceHistoryChart);
  const value = {
    // Months with no credit at all (before the account was topped up) are left out.
    months: months.flatMap((p, i) =>
      charts[i] && Object.values(charts[i]!).some((v) => Number(v) > 0) ? [{ month: p.month, usage: round2(spentIn(charts[i]).spent), estimated: true }] : []
    ),
    dailySpend: recent.days >= 7 && recent.spent > 0 ? recent.spent / recent.days : null,
  };
  historyCache = { at: Date.now(), value };
  return value;
}
