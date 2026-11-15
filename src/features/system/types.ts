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
