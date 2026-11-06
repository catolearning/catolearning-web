import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { LogLevel, LogRange } from '@/features/logs/types';

export const RANGE_HOURS: Record<LogRange, number> = { '24h': 24, '7d': 24 * 7 };

// Shared by the list and the chart, so both always show the same requests.
export function logWhere(params: URLSearchParams): Prisma.LogWhereInput {
  const range: LogRange = params.get('range') === '7d' ? '7d' : '24h';
  const level = params.get('level') as LogLevel | null;
  const search = params.get('search')?.trim();
  const status = search && /^\d{3}$/.test(search) ? Number(search) : null;
  return {
    createdAt: { gte: new Date(Date.now() - RANGE_HOURS[range] * 60 * 60 * 1000) },
    ...(level && ['info', 'warn', 'error'].includes(level) ? { level } : {}),
    ...(search
      ? {
          OR: [
            { url: { contains: search } },
            { method: { equals: search.toUpperCase() } },
            { ip: { contains: search } },
            { error: { contains: search } },
            { userId: { equals: search } },
            ...(status ? [{ status }] : []),
          ],
        }
      : {}),
  };
}
