import 'server-only';
import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';

// Request logs for the admin Logs page. Written after the response is ready
// and never awaited, so logging can't slow down or break a request.

export const LOG_RETENTION_DAYS = 7;
const PRUNE_EVERY_MS = 60 * 60 * 1000;
// Uptime pings and the log viewer itself would only drown out real traffic.
const SKIPPED = [/^\/api\/health$/, /^\/api\/logs(\/|$)/];

let lastPrune = 0;

// Behind nginx the client is X-Real-IP; X-Forwarded-For's first entry is the fallback.
const clientIp = (req: Request) => req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || null;

const errorText = (error: unknown) => {
  if (!error) return null;
  // Our own errors are expected outcomes (404, 403…); only their message is useful.
  if (error instanceof ApiError) return error.message;
  const text = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error);
  return text.slice(0, 4000);
};

export function recordRequest(req: Request, status: number, startedAt: number, userId: string | null, error?: unknown) {
  const url = new URL(req.url);
  if (SKIPPED.some((pattern) => pattern.test(url.pathname))) return;
  const data: Prisma.LogCreateInput = {
    level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
    method: req.method,
    url: (url.pathname + url.search).slice(0, 2000),
    status,
    durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
    ip: clientIp(req),
    userAgent: req.headers.get('user-agent')?.slice(0, 500) ?? null,
    userId,
    error: errorText(error),
  };
  prisma.log.create({ data }).catch((err) => console.error('Could not write request log', err));

  if (Date.now() - lastPrune > PRUNE_EVERY_MS) {
    lastPrune = Date.now();
    const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    prisma.log.deleteMany({ where: { createdAt: { lt: cutoff } } }).catch((err) => console.error('Could not prune request logs', err));
  }
}
