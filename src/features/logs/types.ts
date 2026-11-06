// Request-log types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { Id, ISODate } from '@/shared/types';

export type LogLevel = 'info' | 'warn' | 'error';
export type LogRange = '24h' | '7d';

export interface LogEntry {
  _id: Id;
  createdAt: ISODate;
  level: LogLevel;
  method: string;
  url: string;
  status: number;
  durationMs: number;
  ip: string | null;
  userAgent: string | null;
  /** Null for signed-out requests; email/name are null once the account is deleted. */
  user: { _id: Id; email: string | null; name: string | null } | null;
  error: string | null;
}

export interface LogFilters {
  search?: string;
  level?: LogLevel | '';
  range: LogRange;
}

export interface LogPage {
  items: LogEntry[];
  /** Pass back as `before` to load the next (older) page; null on the last page. */
  nextCursor: string | null;
}

export interface LogStats {
  /** One per hour (24h) or per 6 hours (7d), oldest first. */
  buckets: { start: ISODate; total: number; errors: number }[];
  total: number;
  errors: number;
}
