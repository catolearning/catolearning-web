import type { LogFilters, LogPage, LogStats } from '@/features/logs/types';
import { http } from '@/api/http';

// Empty filters are left out of the query string.
const params = ({ search, level, range }: LogFilters) => ({ search: search || undefined, level: level || undefined, range });

export const listLogs = (filters: LogFilters, before: string | null) => http.get<LogPage>('/logs', { ...params(filters), before: before ?? undefined });

// The browser's UTC offset in minutes, so chart buckets start on its local hours (India is +330).
export const getLogStats = (filters: LogFilters) => http.get<LogStats>('/logs/stats', { ...params(filters), tz: -new Date().getTimezoneOffset() });
