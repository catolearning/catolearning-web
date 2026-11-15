import 'server-only';
import type { DropletPlan, HistoryRange, Series, ServerBilling, ServerHistory } from '@/features/system/types';

// The droplet's history from DigitalOcean's monitoring API (recorded by its do-agent), for the
// admin Server page's graphs. Needs a read-only DIGITALOCEAN_TOKEN; the droplet's id is read from
// the droplet's own metadata service unless DIGITALOCEAN_DROPLET_ID is set. Cached a minute per range.

const API = 'https://api.digitalocean.com/v2/monitoring/metrics/droplet';
const RANGES: Record<HistoryRange, number> = { '1h': 3600, '6h': 6 * 3600, '24h': 24 * 3600, '7d': 7 * 24 * 3600 };
const CACHE_MS = 60_000;

let dropletId: string | null = process.env.DIGITALOCEAN_DROPLET_ID || null;
async function ownDropletId() {
  if (dropletId) return dropletId;
  const res = await fetch('http://169.254.169.254/metadata/v1/id', { signal: AbortSignal.timeout(2000) });
  if (!res.ok) throw new Error('This isn’t running on a DigitalOcean droplet (set DIGITALOCEAN_DROPLET_ID)');
  dropletId = (await res.text()).trim();
  return dropletId;
}

type Result = { metric: Record<string, string>; values: [number, string][] }[];

async function metric(name: string, params: Record<string, string>) {
  const url = `${API}/${name}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.DIGITALOCEAN_TOKEN}` }, signal: AbortSignal.timeout(10_000) });
  if (res.status === 401 || res.status === 403) throw new Error('DigitalOcean refused the API token. Check it has read (monitoring) access.');
  if (!res.ok) throw new Error(`DigitalOcean answered ${res.status}`);
  const body = (await res.json()) as { data?: { result?: Result } };
  return body.data?.result ?? [];
}

const num = (v: string) => Number(v);
/** Adds the series point by point (by timestamp). */
const sum = (result: Result): Series => {
  const at = new Map<number, number>();
  for (const s of result) for (const [t, v] of s.values) at.set(t, (at.get(t) ?? 0) + num(v));
  return [...at.entries()].sort((a, b) => a[0] - b[0]);
};
const ratio = (top: Series, bottom: Series, invert = false): Series => {
  const b = new Map(bottom);
  return top.flatMap(([t, v]) => {
    const total = b.get(t);
    if (!total) return [];
    const share = (v / total) * 100;
    return [[t, Math.round((invert ? 100 - share : share) * 10) / 10]] as Series;
  });
};

/** CPU busy % from cumulative per-mode seconds: 100 − idle's share of the time between points. */
function cpuPercent(result: Result): Series {
  const idle = sum(result.filter((s) => s.metric.mode === 'idle'));
  const total = sum(result);
  const out: Series = [];
  for (let i = 1; i < total.length; i++) {
    const dt = total[i][1] - total[i - 1][1];
    const di = (idle[i]?.[1] ?? 0) - (idle[i - 1]?.[1] ?? 0);
    if (dt > 0) out.push([total[i][0], Math.max(0, Math.min(100, Math.round((1 - di / dt) * 1000) / 10))]);
  }
  return out;
}

const cache = new Map<HistoryRange, { at: number; value: ServerHistory }>();

export async function serverHistory(range: HistoryRange): Promise<ServerHistory> {
  const empty: ServerHistory = { configured: Boolean(process.env.DIGITALOCEAN_TOKEN), error: null, range, cpu: [], memory: [], disk: [], inbound: [], outbound: [], load: [] };
  if (!empty.configured) return empty;
  const hit = cache.get(range);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  try {
    const host_id = await ownDropletId();
    const end = Math.floor(Date.now() / 1000);
    const p = { host_id, start: String(end - RANGES[range]), end: String(end) };
    const [cpu, memAvail, memTotal, fsFree, fsSize, inbound, outbound, load] = await Promise.all([
      metric('cpu', p),
      metric('memory_available', p),
      metric('memory_total', p),
      metric('filesystem_free', p),
      metric('filesystem_size', p),
      metric('bandwidth', { ...p, interface: 'public', direction: 'inbound' }),
      metric('bandwidth', { ...p, interface: 'public', direction: 'outbound' }),
      metric('load_1', p),
    ]);
    // Bandwidth comes in megabits per second; the page shows bytes.
    const bytes = (s: Series): Series => s.map(([t, v]) => [t, Math.round((v * 1_000_000) / 8)]);
    const rootFs = (r: Result) => r.filter((s) => (s.metric.mountpoint ?? '/') === '/');
    const value: ServerHistory = {
      ...empty,
      cpu: cpuPercent(cpu),
      memory: ratio(sum(memAvail), sum(memTotal), true),
      disk: ratio(sum(rootFs(fsFree)), sum(rootFs(fsSize)), true),
      inbound: bytes(sum(inbound)),
      outbound: bytes(sum(outbound)),
      load: sum(load).map(([t, v]) => [t, Math.round(v * 100) / 100]),
    };
    cache.set(range, { at: Date.now(), value });
    return value;
  } catch (error) {
    return { ...empty, error: error instanceof Error ? error.message : 'Couldn’t load DigitalOcean’s graphs' };
  }
}

// ---- Plan and billing ----------------------------------------------------------------

type Size = { slug: string; memory: number; vcpus: number; disk: number; price_monthly: number; available: boolean; regions: string[] };
const plan = (s: Size): DropletPlan => ({ slug: s.slug, memoryMb: s.memory, vcpus: s.vcpus, diskGb: s.disk, priceMonthly: s.price_monthly });

export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.digitalocean.com/v2${path}`, {
    headers: { Authorization: `Bearer ${process.env.DIGITALOCEAN_TOKEN}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) throw new Error('DigitalOcean refused the API token for billing. It needs read access to billing and droplets.');
  if (!res.ok) throw new Error(`DigitalOcean answered ${res.status}`);
  return res.json() as Promise<T>;
}

let billingCache: { at: number; value: ServerBilling } | null = null;
const BILLING_CACHE_MS = 10 * 60_000;

/** The droplet's plan and price, the plans above it, and the account's bill (DigitalOcean bills in US dollars). */
export async function serverBilling(): Promise<ServerBilling> {
  const empty: ServerBilling = { configured: Boolean(process.env.DIGITALOCEAN_TOKEN), error: null, droplet: null, upgrades: [], monthToDate: null, balanceDue: null, invoices: [] };
  if (!empty.configured) return empty;
  if (billingCache && Date.now() - billingCache.at < BILLING_CACHE_MS) return billingCache.value;
  try {
    const id = await ownDropletId();
    const [{ droplet }, balance, invoices, { sizes }] = await Promise.all([
      get<{ droplet: { name: string; size: Size; region: { slug: string; name: string }; features?: string[] } }>(`/droplets/${id}`),
      get<{ month_to_date_usage?: string; balance_due?: string }>('/customers/my/balance'),
      get<{ invoices?: { invoice_period: string; amount: string }[] }>('/customers/my/invoices?per_page=6'),
      get<{ sizes: Size[] }>('/sizes?per_page=200'),
    ]);
    const current = droplet.size;
    const value: ServerBilling = {
      ...empty,
      droplet: { ...plan(current), name: droplet.name, region: droplet.region.name, backups: Boolean(droplet.features?.includes('backups')) },
      // Same family of plans (e.g. "s-" basic droplets), more memory, offered where this droplet is.
      upgrades: sizes
        .filter((s) => s.available && s.regions.includes(droplet.region.slug) && s.slug.split('-')[0] === current.slug.split('-')[0] && s.memory > current.memory)
        .sort((a, b) => a.price_monthly - b.price_monthly)
        .slice(0, 3)
        .map(plan),
      monthToDate: balance.month_to_date_usage == null ? null : Number(balance.month_to_date_usage),
      balanceDue: balance.balance_due == null ? null : Number(balance.balance_due),
      invoices: (invoices.invoices ?? []).map((i) => ({ period: i.invoice_period, amount: Number(i.amount) })),
    };
    billingCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    return { ...empty, error: error instanceof Error ? error.message : 'Couldn’t load DigitalOcean billing' };
  }
}
