import 'server-only';
import { X509Certificate } from 'node:crypto';
import { readFileSync, readdirSync, statSync, statfsSync } from 'node:fs';
import { cpus, loadavg, release, totalmem, freemem, uptime as osUptime } from 'node:os';
import path from 'node:path';
import type { ServerHealth, Warning } from '@/features/system/types';
import { prisma } from './db';

// Live health of the machine the app runs on, read straight from it (Linux /proc and the file
// system), for the admin Server page. Every read is guarded: off the VPS (e.g. in development)
// missing pieces come back null instead of failing the page.

const BACKUP_DIR = process.env.BACKUP_DIR || '/var/lib/catolearning/backups';
const BACKUP_LOG = process.env.BACKUP_LOG || '/var/log/catolearning-backup.log';

const tryRead = <T>(read: () => T): T | null => {
  try {
    return read();
  } catch {
    return null;
  }
};

/** MemAvailable and swap from /proc/meminfo (what's really free, counting reclaimable cache). */
function meminfo() {
  const text = tryRead(() => readFileSync('/proc/meminfo', 'utf8'));
  const kb = (key: string) => Number(text?.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'))?.[1] ?? NaN) * 1024;
  const available = kb('MemAvailable');
  return {
    available: Number.isFinite(available) ? available : freemem(),
    swapTotal: Number.isFinite(kb('SwapTotal')) ? kb('SwapTotal') : 0,
    swapFree: Number.isFinite(kb('SwapFree')) ? kb('SwapFree') : 0,
  };
}

function databaseBytes() {
  const url = process.env.DATABASE_URL ?? '';
  const file = url.startsWith('file:') ? path.resolve(url.slice(5)) : null;
  if (!file) return null;
  const size = (f: string) => tryRead(() => statSync(f).size) ?? 0;
  const main = tryRead(() => statSync(file).size);
  return main == null ? null : main + size(`${file}-wal`);
}

function backups() {
  const files = tryRead(() => readdirSync(BACKUP_DIR).filter((f) => /^db-\d{8}-\d{4}\.db(\.gz)?$/.test(f))) ?? [];
  const newest = files
    .map((f) => tryRead(() => statSync(path.join(BACKUP_DIR, f)).mtime))
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  // The nightly script ends with "Copied <name> off-site" when the copy reached Bunny Storage.
  const log = tryRead(() => readFileSync(BACKUP_LOG, 'utf8').trim().split('\n').slice(-6).join('\n'));
  return { lastAt: newest?.toISOString() ?? null, offsite: log == null ? null : /Copied .* off-site/.test(log.split('\n').at(-1) ?? ''), count: files.length };
}

function certificateExpiry() {
  const host = tryRead(() => new URL(process.env.NEXT_PUBLIC_SITE_URL || '').hostname);
  if (!host) return null;
  const pem = tryRead(() => readFileSync(`/etc/letsencrypt/live/${host}/fullchain.pem`, 'utf8'));
  return pem ? (tryRead(() => new Date(new X509Certificate(pem).validTo).toISOString()) ?? null) : null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const pct = (used: number, total: number) => (total ? Math.round((used / total) * 100) : 0);

export async function serverHealth(): Promise<ServerHealth> {
  const mem = meminfo();
  const disk = tryRead(() => statfsSync('/'));
  const cpuCount = cpus().length || 1;
  const load = loadavg().map((n) => Math.round(n * 100) / 100) as [number, number, number];
  const [requestsLastHour, errorsLast24h] = await Promise.all([
    prisma.log.count({ where: { createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } }),
    prisma.log.count({ where: { status: { gte: 500 }, createdAt: { gte: new Date(Date.now() - DAY_MS) } } }),
  ]);
  const health: ServerHealth = {
    checkedAt: new Date().toISOString(),
    host: { kernel: release(), node: process.version, uptimeSeconds: Math.round(osUptime()), cpus: cpuCount },
    load,
    memory: { totalBytes: totalmem(), availableBytes: mem.available },
    swap: { totalBytes: mem.swapTotal, freeBytes: mem.swapFree },
    disk: { totalBytes: disk ? disk.blocks * disk.bsize : 0, freeBytes: disk ? disk.bavail * disk.bsize : 0 },
    app: { memoryBytes: process.memoryUsage().rss, uptimeSeconds: Math.round(process.uptime()), databaseBytes: databaseBytes() },
    backup: backups(),
    certificate: { expiresAt: certificateExpiry() },
    traffic: { requestsLastHour, errorsLast24h },
    warnings: [],
  };

  // Plain-words warnings, worst first.
  const warnings: Warning[] = [];
  const memUsed = pct(health.memory.totalBytes - health.memory.availableBytes, health.memory.totalBytes);
  const diskUsed = pct(health.disk.totalBytes - health.disk.freeBytes, health.disk.totalBytes);
  const swapUsed = pct(health.swap.totalBytes - health.swap.freeBytes, health.swap.totalBytes);
  if (memUsed >= 90) warnings.push({ level: 'danger', message: `Memory is ${memUsed}% full. Upgrade the server's RAM before a big live test or ad campaign.` });
  else if (memUsed >= 80) warnings.push({ level: 'warn', message: `Memory is ${memUsed}% full. Keep an eye on it during busy times.` });
  if (health.swap.totalBytes === 0 && health.disk.totalBytes) warnings.push({ level: 'warn', message: 'There is no swap. A busy moment could run out of memory and restart the app.' });
  else if (swapUsed >= 50) warnings.push({ level: 'warn', message: `Swap is ${swapUsed}% used: the server is short of memory and is slowing down. More RAM would help.` });
  if (diskUsed >= 90) warnings.push({ level: 'danger', message: `The disk is ${diskUsed}% full. Free up space or resize the disk.` });
  else if (diskUsed >= 80) warnings.push({ level: 'warn', message: `The disk is ${diskUsed}% full.` });
  if (load[1] >= cpuCount * 1.5) warnings.push({ level: 'danger', message: 'The CPU has been overloaded for the last 5 minutes. Pages may be slow.' });
  else if (load[1] >= cpuCount) warnings.push({ level: 'warn', message: 'The CPU has been fully busy for the last 5 minutes.' });
  if (health.backup.lastAt == null) {
    if (health.disk.totalBytes) warnings.push({ level: 'warn', message: 'No nightly backup was found on this machine.' });
  } else if (Date.now() - Date.parse(health.backup.lastAt) > 1.5 * DAY_MS) warnings.push({ level: 'danger', message: 'The last nightly backup is more than a day old. Check the backup job.' });
  if (health.backup.offsite === false) warnings.push({ level: 'danger', message: "Last night's backup didn't reach Bunny Storage. Check the backup log." });
  if (health.certificate.expiresAt && Date.parse(health.certificate.expiresAt) - Date.now() < 14 * DAY_MS)
    warnings.push({ level: 'danger', message: 'The HTTPS certificate expires within 14 days and hasn’t renewed. Check certbot.' });
  if (errorsLast24h >= 20) warnings.push({ level: 'warn', message: `${errorsLast24h} server errors in the last 24 hours. See Logs.` });
  health.warnings = warnings.sort((a, b) => (a.level === b.level ? 0 : a.level === 'danger' ? -1 : 1));
  return health;
}
