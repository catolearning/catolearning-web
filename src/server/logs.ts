import 'server-only';
import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';

// Request logs for the admin Logs page. Written after the response is ready
// and never awaited, so logging can't slow down or break a request. They're
// written in batches (at most one insert per FLUSH_MS): during a mock test
// every save is a request, and one write per request doubled the database work.

export const LOG_RETENTION_DAYS = 7;
const PRUNE_EVERY_MS = 60 * 60 * 1000;
// Uptime pings, the log viewer itself and the presence heartbeats (the admin panel's, and an educator's
// course editor's) would only drown out real traffic.
const SKIPPED = [/^\/api\/health$/, /^\/api\/logs(\/|$)/, /^\/api\/presence$/, /^\/api\/educator\/courses\/[^/]+\/editing$/];
// Mock test answer saves: every student sends one per answer, ~180 in a 3-hour test.
// Only failed ones are worth a row; a room of students would otherwise fill the table.
const QUIET_WHEN_OK = /^PATCH \/api\/me\/attempts\/[^/]+$/;

let lastPrune = 0;

const FLUSH_MS = 1000;
const MAX_PENDING = 5000;
let pending: Prisma.LogCreateManyInput[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function flushLogs() {
  flushTimer = null;
  const batch = pending;
  pending = [];
  if (batch.length) prisma.log.createMany({ data: batch }).catch((err) => console.error('Could not write request logs', err));
}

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
  if (status < 400 && QUIET_WHEN_OK.test(`${req.method} ${url.pathname}`)) return;
  const data: Prisma.LogCreateManyInput = {
    createdAt: new Date(),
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
  // Under a flood the oldest unwritten entries give way rather than memory growing without bound.
  if (pending.length >= MAX_PENDING) pending.shift();
  pending.push(data);
  flushTimer ??= setTimeout(flushLogs, FLUSH_MS);

  if (Date.now() - lastPrune > PRUNE_EVERY_MS) {
    lastPrune = Date.now();
    const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    prisma.log.deleteMany({ where: { createdAt: { lt: cutoff } } }).catch((err) => console.error('Could not prune request logs', err));
  }
}
