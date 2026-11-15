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
}
