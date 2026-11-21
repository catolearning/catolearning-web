// Server health as the admin Server page receives it.

export interface Warning {
  level: 'warn' | 'danger';
  message: string;
}

export interface ServerHealth {
  checkedAt: string;
  host: { kernel: string; node: string; uptimeSeconds: number; cpus: number };
  /** 1, 5 and 15 minute load averages; 1.0 per CPU means fully busy. */
  load: [number, number, number];
  memory: { totalBytes: number; availableBytes: number };
  swap: { totalBytes: number; freeBytes: number };
  disk: { totalBytes: number; freeBytes: number };
  app: { memoryBytes: number; uptimeSeconds: number; databaseBytes: number | null };
  backup: { lastAt: string | null; offsite: boolean | null; count: number };
  certificate: { expiresAt: string | null };
  traffic: { requestsLastHour: number; errorsLast24h: number };
  warnings: Warning[];
}

export type HistoryRange = '1h' | '6h' | '24h' | '7d';

/** [unix seconds, value] points. */
export type Series = [number, number][];

export interface ServerHistory {
  /** False until a DigitalOcean API token is set on the server. */
  configured: boolean;
  /** Why it couldn't be loaded, in plain words. */
  error: string | null;
  range: HistoryRange;
  /** CPU used, in percent. */
  cpu: Series;
  /** Memory used, in percent. */
  memory: Series;
  /** Disk used, in percent. */
  disk: Series;
  /** Public network, in bytes per second. */
  inbound: Series;
  outbound: Series;
  load: Series;
}

// ---- Bunny.net ------------------------------------------------------------------------

export type BunnyRange = '7d' | '30d' | '90d';

export interface BunnyVideoStat {
  guid: string;
  title: string;
  views: number;
  lengthSeconds: number;
}

/** Bunny Stream: how students watch the course videos. */
export interface BunnyStreamStats {
  configured: boolean;
  error: string | null;
  range: BunnyRange;
  /** [unix seconds of the day, views] */
  views: Series;
  /** [unix seconds of the day, watch time in seconds] */
  watchSeconds: Series;
  totalViews: number;
  totalWatchSeconds: number;
  /** Two-letter country code → views, most first. */
  countries: { code: string; views: number; watchSeconds: number }[];
  /** All-time views per video (Bunny counts them since upload). */
  topVideos: BunnyVideoStat[];
  library: { videos: number; storageBytes: number; hoursOfVideo: number };
}

/** The bunny.net account: needs the account API key (BUNNY_ACCOUNT_API_KEY). */
export interface BunnyAccountStats {
  configured: boolean;
  error: string | null;
  range: BunnyRange;
  balance: number | null;
  thisMonthCharges: number | null;
  /** [unix seconds of the day, bytes] */
  bandwidth: Series;
  totalBandwidthBytes: number;
  cacheHitRate: number | null;
  /** The lesson-PDF storage zone (and its backups folder). */
  storage: { name: string; bytes: number; files: number } | null;
  /** This month's charges by kind, in dollars. */
  chargesByKind: { label: string; amount: number }[];
  /** Usage per month, newest first; past months are worked out from the daily balance. */
  months: { month: string; usage: number; estimated: boolean }[];
  /** Money paid in (top-ups), newest first. */
  payments: { day: string; amount: number; method: string }[];
  autoRecharge: { enabled: boolean; threshold: number; amount: number };
  /** Average spend a day over the last 30 days, and how long the balance lasts at that rate. */
  dailySpend: number | null;
  daysLeft: number | null;
  lowBalance: boolean;
  /** Bandwidth by region for the period, most first, and the busiest Bunny locations. */
  regions: { region: string; bytes: number }[];
  locations: { name: string; bytes: number }[];
}

/** Something on the admin Dashboard that needs attention. */
export interface AdminAlert {
  level: 'warn' | 'danger';
  message: string;
  href: string;
}

// ---- DigitalOcean plan and billing ------------------------------------------------------

export interface DropletPlan {
  slug: string;
  memoryMb: number;
  vcpus: number;
  diskGb: number;
  /** US dollars a month. */
  priceMonthly: number;
}

export interface ServerBilling {
  configured: boolean;
  error: string | null;
  droplet: (DropletPlan & { name: string; region: string; backups: boolean }) | null;
  /** The next plans up with more memory, cheapest first (in the same region). */
  upgrades: DropletPlan[];
  /** US dollars. */
  monthToDate: number | null;
  balanceDue: number | null;
  /** Past monthly invoices, newest first. */
  invoices: { period: string; amount: number }[];
}

// ---- Uptime (src/server/uptime.ts) ----

/** A day's bar: fine, short blips or slow, an outage of 5 minutes or more, or nothing measured. */
export type UptimeDayState = 'ok' | 'minor' | 'major' | 'none';

export interface UptimeComponent {
  key: 'website' | 'database' | 'video' | 'storage' | 'payments' | 'email';
  name: string;
  /** Minutes between checks. */
  every: 1 | 5;
  /** off: not set up on this server (no keys), so not checked. */
  current: 'up' | 'slow' | 'down' | 'unknown' | 'off';
  lastCheckedAt: string | null;
  lastMs: number | null;
  /** Why the last check failed. */
  detail: string | null;
  /** Percent of the time up over the last 1, 7, 30 and 90 days (since monitoring began); null before any check. */
  uptime: { d1: number | null; d7: number | null; d30: number | null; d90: number | null };
  /** The last 90 India-calendar days, oldest first. */
  days: { day: string; state: UptimeDayState; downMinutes: number; checks: number; failed: number; avgMs: number | null }[];
}

export interface UptimeIncidentRow {
  id: string;
  component: string;
  name: string;
  startedAt: string;
  /** null while it's still going on. */
  endedAt: string | null;
  /** How long it lasted (so far, while ongoing). */
  seconds: number;
  cause: string;
}

export interface OutsideMonitor {
  name: string;
  url: string;
  status: 'up' | 'down' | 'paused' | 'unknown';
  uptime: { d1: number | null; d7: number | null; d30: number | null; d90: number | null };
  avgMs: number | null;
  downtimes: { startedAt: string; minutes: number; reason: string }[];
  days: { day: string; state: UptimeDayState; downMinutes: number }[];
}

/** UptimeRobot's view from outside; configured is false until UPTIMEROBOT_API_KEY is set. */
export interface OutsideStatus {
  configured: boolean;
  error: string | null;
  monitors: OutsideMonitor[];
}

export interface UptimeSummary {
  checkedAt: string;
  status: 'operational' | 'degraded' | 'outage' | 'unknown';
  components: UptimeComponent[];
  /** The website's response time in ms: per 10 minutes over a day, per hour over a week. */
  responseTime: { day: Series; week: Series };
  incidents: UptimeIncidentRow[];
  /** When the app started again (deploys and restarts), the last 14 days, newest first. */
  restarts: string[];
  outside: OutsideStatus;
}
