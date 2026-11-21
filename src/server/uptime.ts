import 'server-only';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import type { UptimeComponent, UptimeDayState, UptimeSummary, OutsideMonitor, OutsideStatus, Series } from '@/features/system/types';
import { prisma } from './db';
import { emailReady, sendEmail } from './email';

// Uptime monitoring for the admin Server page, like the status pages of well-known apps.
//
// From inside: a timer started with the app (instrumentation.ts) checks the website and the database
// every minute, and Bunny Stream, Bunny Storage, Razorpay and Resend every five, writing each result
// as an UptimeCheck row and adding it to that day's UptimeDay totals. Two failed checks in a row open
// an incident; the next good check closes it. Full admins get an email once an incident has lasted
// five minutes, and when it ends.
//
// Every stretch the app itself was down is recorded too, to within a few seconds, deploys included:
// the running app updates a heartbeat every 10 seconds (and when it's told to stop), and on start-up
// it checks the website every second until it answers. The time from the last heartbeat to that
// answer is an incident: "Deploy" when the release folder changed, otherwise a crash or restart.
//
// From outside: UptimeRobot, when UPTIMEROBOT_API_KEY is set, checks the public site from elsewhere,
// which is the only way to see outages the app can't (the whole server, nginx, the certificate, the
// network). Its results are read on demand (cached five minutes) and shown beside the inside checks.

const MINUTE = 60_000;
const DAY_MS = 24 * 60 * MINUTE;
/** Website responses slower than this count as slow (amber), not down. */
const SLOW_MS = 3000;
const TIMEOUT_MS = 10_000;
const HEARTBEAT_MS = 10_000;
/** On start-up, how long to keep checking for the site to answer before giving up on timing the gap. */
const STARTUP_PROBE_MS = 5 * MINUTE;
/** An incident open this long emails the full admins. */
const EMAIL_AFTER_MS = 5 * MINUTE;
const KEEP_CHECKS_MS = 14 * DAY_MS;
const KEEP_DAYS = 400;
const KEEP_INCIDENTS_MS = 366 * DAY_MS;
const BAR_DAYS = 90;

type Key = UptimeComponent['key'];

interface Part {
  key: Key;
  name: string;
  /** Minutes between checks. */
  every: 1 | 5;
  configured: () => boolean;
  check: () => Promise<void>;
}

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || `http://127.0.0.1:${process.env.PORT || 3000}`).replace(/\/$/, '');

// A request that must answer 2xx within the timeout; anything else is the reason it failed.
async function expectOk(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
  if (!res.ok) throw new Error(`Answered ${res.status} ${res.statusText}`.trim());
  await res.body?.cancel();
}

const PARTS: Part[] = [
  {
    key: 'website',
    name: 'Website',
    every: 1,
    configured: () => true,
    // Through the public address (nginx and the certificate too, on the server), a page that costs nothing to render.
    check: () => expectOk(`${site()}/robots.txt`),
  },
  {
    key: 'database',
    name: 'Database',
    every: 1,
    configured: () => true,
    check: async () => {
      await prisma.$queryRaw`SELECT 1`;
    },
  },
  {
    key: 'video',
    name: 'Video (Bunny Stream)',
    every: 5,
    configured: () => Boolean(process.env.BUNNY_LIBRARY_ID && process.env.BUNNY_API_KEY),
    check: () =>
      expectOk(`https://video.bunnycdn.com/library/${process.env.BUNNY_LIBRARY_ID}/videos?page=1&itemsPerPage=1`, {
        headers: { AccessKey: process.env.BUNNY_API_KEY!, accept: 'application/json' },
      }),
  },
  {
    key: 'storage',
    name: 'PDF storage (Bunny Storage)',
    every: 5,
    configured: () => Boolean(process.env.BUNNY_STORAGE_ZONE && process.env.BUNNY_STORAGE_PASSWORD),
    check: () => {
      const host = process.env.BUNNY_STORAGE_HOST || 'storage.bunnycdn.com';
      const base = host.includes('://') ? host.replace(/\/$/, '') : `https://${host}`;
      return expectOk(`${base}/${process.env.BUNNY_STORAGE_ZONE}/`, { headers: { AccessKey: process.env.BUNNY_STORAGE_PASSWORD! } });
    },
  },
  {
    key: 'payments',
    name: 'Payments (Razorpay)',
    every: 5,
    configured: () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    check: () =>
      expectOk('https://api.razorpay.com/v1/payments?count=1', {
        headers: { Authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}` },
      }),
  },
  {
    key: 'email',
    name: 'Email (Resend)',
    every: 5,
    configured: () => Boolean(process.env.RESEND_API_KEY),
    check: () => expectOk('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } }),
  },
];

/** "2026-11-21" in India's calendar. */
const indiaDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// ---- Running the checks ----------------------------------------------------------------------

async function runCheck(part: Part) {
  const started = Date.now();
  let ok = true;
  let detail: string | null = null;
  try {
    await part.check();
  } catch (error) {
    ok = false;
    detail = error instanceof Error ? (error.name === 'TimeoutError' ? `No answer in ${TIMEOUT_MS / 1000} seconds` : error.message) : 'Failed';
  }
  const ms = Date.now() - started;
  const at = new Date();
  const slow = part.key === 'website' && ok && ms > SLOW_MS ? 1 : 0;
  await prisma.uptimeCheck.create({ data: { component: part.key, ok, ms, detail, at } });
  // The day's totals, in one statement (SQLite upsert), for the 90-day bars.
  await prisma.$executeRaw`
    INSERT INTO "UptimeDay" ("component", "day", "checks", "failed", "slow", "totalMs", "maxMs")
    VALUES (${part.key}, ${indiaDay(at)}, 1, ${ok ? 0 : 1}, ${slow}, ${ms}, ${ms})
    ON CONFLICT ("component", "day") DO UPDATE SET
      "checks" = "checks" + 1, "failed" = "failed" + ${ok ? 0 : 1}, "slow" = "slow" + ${slow},
      "totalMs" = "totalMs" + ${ms}, "maxMs" = MAX("maxMs", ${ms})`;
  await trackIncident(part, ok, detail, at);
}

async function trackIncident(part: Part, ok: boolean, detail: string | null, at: Date) {
  const open = await prisma.uptimeIncident.findFirst({ where: { component: part.key, endedAt: null }, orderBy: { startedAt: 'desc' } });
  if (ok) {
    if (!open) return;
    await prisma.uptimeIncident.update({ where: { id: open.id }, data: { endedAt: at } });
    if (open.emailedAt) void emailAdmins(`${part.name} is working again`, `${part.name} is working again after ${minutesLabel((at.getTime() - open.startedAt.getTime()) / MINUTE)}.`);
    return;
  }
  if (!open) {
    // Two failures in a row: a single blip isn't an incident.
    const [, previous] = await prisma.uptimeCheck.findMany({ where: { component: part.key }, orderBy: { at: 'desc' }, take: 2 });
    if (previous && !previous.ok) await prisma.uptimeIncident.create({ data: { component: part.key, startedAt: previous.at, cause: detail ?? 'Failed' } });
    return;
  }
  if (!open.emailedAt && at.getTime() - open.startedAt.getTime() >= EMAIL_AFTER_MS) {
    await prisma.uptimeIncident.update({ where: { id: open.id }, data: { emailedAt: at } });
    void emailAdmins(`${part.name} is down`, `${part.name} has been failing since ${clock(open.startedAt)}: ${open.cause}.`);
  }
}

const minutesLabel = (m: number) => (m < 1 ? 'under a minute' : m < 90 ? `${Math.round(m)} minute${Math.round(m) === 1 ? '' : 's'}` : `${(m / 60).toFixed(1)} hours`);
const clock = (d: Date) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// The full admins (ADMIN_EMAILS), logged like the Bunny credit alert so Messages shows it.
async function emailAdmins(subject: string, message: string) {
  if (!emailReady()) return;
  const link = `${site()}/admin/server`;
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
  for (const to of admins) {
    const html = `<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2937">${message}</p><p style="font-family:Arial,sans-serif"><a href="${link}" style="color:#1d4ed8">Open the Server page</a></p>`;
    const result = await sendEmail({ to, subject, html, text: `${message}\n\n${link}` }).catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    await prisma.outboundMessage.create({
      data: { channel: 'email', kind: 'admin_alert', to, subject, html, status: result.ok ? 'sent' : 'failed', error: result.ok ? null : result.error },
    });
  }
}

/** The release folder the app runs from (/opt/app/releases/<commit>/app on the server; "dev" locally). */
function currentRelease() {
  try {
    const dir = realpathSync(process.cwd());
    const parts = dir.split(path.sep);
    const at = parts.lastIndexOf('releases');
    return at >= 0 && parts[at + 1] ? parts[at + 1] : dir;
  } catch {
    return 'unknown';
  }
}

/** A release as people read it: a commit's first 7 characters, or a folder's name. */
const releaseLabel = (release: string) => (/^[0-9a-f]{7,40}$/.test(release) ? release.slice(0, 7) : path.basename(release));

const beat = (release: string, stopping = false) =>
  prisma.uptimeHeartbeat.upsert({ where: { id: 1 }, create: { id: 1, at: new Date(), release, stopping }, update: { at: new Date(), release, stopping } });

/** Checks the website every second until it answers; resolves with when it did (null if it never did). */
async function firstAnswer(): Promise<Date | null> {
  const until = Date.now() + STARTUP_PROBE_MS;
  while (Date.now() < until) {
    try {
      await expectOk(`${site()}/robots.txt`);
      return new Date();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  return null;
}

// When the app starts: the site was down from the last heartbeat of the app before (or the moment it
// was told to stop) until this app answers. Every such stretch is an incident, however short.
async function recordStartup(release: string) {
  const previous = await prisma.uptimeHeartbeat.findUnique({ where: { id: 1 } });
  const back = await firstAnswer();
  const startedAt = new Date();
  if (previous && back && back > previous.at) {
    // Any incident left open when it went down ends where the downtime began.
    await prisma.uptimeIncident.updateMany({ where: { endedAt: null, startedAt: { lt: previous.at } }, data: { endedAt: previous.at } });
    const deploy = previous.release !== release;
    await prisma.uptimeIncident.create({
      data: {
        component: 'website',
        startedAt: previous.at,
        endedAt: back,
        cause: deploy
          ? `Deploy: the site was restarting with a new release (${releaseLabel(release)})`
          : previous.stopping
            ? 'Restart: the app was stopped and started again'
            : 'The app or the server was down (a crash, or the server restarting) until the app started again',
      },
    });
  }
  await prisma.uptimeCheck.create({
    data: { component: 'restart', ok: true, at: back ?? startedAt, detail: previous && previous.release !== release ? `Deploy of ${releaseLabel(release)}` : 'The app started' },
  });
}

async function prune() {
  const now = Date.now();
  await prisma.uptimeCheck.deleteMany({ where: { at: { lt: new Date(now - KEEP_CHECKS_MS) } } });
  await prisma.uptimeIncident.deleteMany({ where: { startedAt: { lt: new Date(now - KEEP_INCIDENTS_MS) } } });
  await prisma.uptimeDay.deleteMany({ where: { day: { lt: indiaDay(new Date(now - KEEP_DAYS * DAY_MS)) } } });
}

// One monitor per process, even when the dev server reloads this module.
const globalForUptime = globalThis as unknown as { uptimeStarted?: boolean };

/** Started once per process by instrumentation.ts: the heartbeat, then a check every minute until the process ends. */
export function startUptimeMonitor() {
  if (globalForUptime.uptimeStarted) return;
  globalForUptime.uptimeStarted = true;
  const release = currentRelease();
  let tick = 0;
  const run = async () => {
    const minute = tick++;
    for (const part of PARTS) {
      if (minute % part.every !== 0 || !part.configured()) continue;
      await runCheck(part).catch((error) => console.error(`uptime check ${part.key} failed to record`, error));
    }
    if (minute % (24 * 60) === 0) await prune().catch((error) => console.error('uptime prune failed', error));
  };
  void (async () => {
    // Timed first, before this app's own heartbeat replaces the previous one.
    await recordStartup(release).catch((error) => console.error('uptime start-up record failed', error));
    await beat(release).catch(() => {});
    setInterval(() => void beat(release).catch(() => {}), HEARTBEAT_MS).unref?.();
    void run();
    setInterval(() => void run(), MINUTE).unref?.();
  })();
  // Told to stop (a deploy or a restart): note the moment, so the downtime starts there rather than
  // at the last 10-second heartbeat. Best effort; Next.js shuts the server down on these signals.
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => void beat(release, true).catch(() => {}));
}

// ---- The summary for the Server page ---------------------------------------------------------

const overlap = (startA: number, endA: number, startB: number, endB: number) => Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));

/** Midnight in India for a "2026-11-21" day, as a timestamp. */
const indiaMidnight = (day: string) => Date.parse(`${day}T00:00:00+05:30`);

export async function uptimeSummary(): Promise<UptimeSummary> {
  const now = Date.now();
  const since = new Date(now - BAR_DAYS * DAY_MS);
  const days = Array.from({ length: BAR_DAYS }, (_, i) => indiaDay(new Date(now - (BAR_DAYS - 1 - i) * DAY_MS)));
  const [dayRows, incidents, latest, firsts, website, restarts] = await Promise.all([
    prisma.uptimeDay.findMany({ where: { day: { gte: days[0] } } }),
    prisma.uptimeIncident.findMany({ where: { OR: [{ startedAt: { gte: since } }, { endedAt: null }] }, orderBy: { startedAt: 'desc' } }),
    Promise.all(PARTS.map((p) => prisma.uptimeCheck.findFirst({ where: { component: p.key }, orderBy: { at: 'desc' } }))),
    Promise.all(PARTS.map((p) => prisma.uptimeDay.findFirst({ where: { component: p.key }, orderBy: { day: 'asc' } }))),
    prisma.uptimeCheck.findMany({ where: { component: 'website', at: { gte: new Date(now - 7 * DAY_MS) } }, orderBy: { at: 'asc' }, select: { at: true, ms: true, ok: true } }),
    prisma.uptimeCheck.findMany({ where: { component: 'restart', at: { gte: new Date(now - 14 * DAY_MS) } }, orderBy: { at: 'desc' }, select: { at: true } }),
  ]);
  const byDay = new Map(dayRows.map((r) => [`${r.component}|${r.day}`, r]));

  const components: UptimeComponent[] = PARTS.map((part, i) => {
    const mine = incidents.filter((x) => x.component === part.key);
    const span = (x: (typeof mine)[number]) => [x.startedAt.getTime(), x.endedAt?.getTime() ?? now] as const;
    const downIn = (from: number, to: number) => mine.reduce((sum, x) => sum + overlap(from, to, ...span(x)), 0) / MINUTE;
    const firstDay = firsts[i]?.day;
    const watchedFrom = firstDay ? indiaMidnight(firstDay) : null;
    const uptime = (n: number) => {
      if (watchedFrom == null) return null;
      const from = Math.max(now - n * DAY_MS, watchedFrom);
      const minutes = (now - from) / MINUTE;
      return minutes <= 0 ? null : Math.max(0, Math.min(100, 100 * (1 - downIn(from, now) / minutes)));
    };
    const bars = days.map((day) => {
      const row = byDay.get(`${part.key}|${day}`);
      const start = indiaMidnight(day);
      const down = downIn(start, Math.min(start + DAY_MS, now));
      const downMinutes = Math.round(down);
      const checks = row?.checks ?? 0;
      const failed = row?.failed ?? 0;
      const slow = row?.slow ?? 0;
      const state: UptimeDayState =
        !checks && !down ? 'none' : downMinutes >= 5 ? 'major' : down > 0 || failed > 0 || slow > checks * 0.1 ? 'minor' : 'ok';
      return { day, state, downMinutes, checks, failed, avgMs: checks ? Math.round((row?.totalMs ?? 0) / checks) : null };
    });
    const last = latest[i];
    const openIncident = mine.find((x) => !x.endedAt);
    const current: UptimeComponent['current'] = !part.configured()
      ? 'off'
      : !last
        ? 'unknown'
        : openIncident || !last.ok
          ? 'down'
          : part.key === 'website' && (last.ms ?? 0) > SLOW_MS
            ? 'slow'
            : 'up';
    return {
      key: part.key,
      name: part.name,
      every: part.every,
      current,
      lastCheckedAt: last?.at.toISOString() ?? null,
      lastMs: last?.ms ?? null,
      detail: last && !last.ok ? last.detail : null,
      uptime: { d1: uptime(1), d7: uptime(7), d30: uptime(30), d90: uptime(BAR_DAYS) },
      days: bars,
    };
  });

  // The website's response time: averages per 10 minutes over the last day, per hour over the week.
  const bucket = (ms: number, from: number): Series => {
    const sums = new Map<number, [number, number]>();
    for (const c of website) {
      const t = c.at.getTime();
      if (t < from || c.ms == null || !c.ok) continue;
      const key = Math.floor(t / ms) * ms;
      const [s, n] = sums.get(key) ?? [0, 0];
      sums.set(key, [s + c.ms, n + 1]);
    }
    return [...sums.entries()].sort((a, b) => a[0] - b[0]).map(([t, [s, n]]) => [t / 1000, Math.round(s / n)]);
  };

  const live = components.filter((c) => c.current !== 'off');
  const status: UptimeSummary['status'] = live.some((c) => c.current === 'down')
    ? live.some((c) => c.current === 'down' && (c.key === 'website' || c.key === 'database'))
      ? 'outage'
      : 'degraded'
    : live.some((c) => c.current === 'slow')
      ? 'degraded'
      : live.some((c) => c.current === 'up')
        ? 'operational'
        : 'unknown';

  const names = new Map(PARTS.map((p) => [p.key, p.name]));
  return {
    checkedAt: new Date(now).toISOString(),
    status,
    components,
    responseTime: { day: bucket(10 * MINUTE, now - DAY_MS), week: bucket(60 * MINUTE, now - 7 * DAY_MS) },
    incidents: incidents.slice(0, 50).map((x) => ({
      id: x.id,
      component: x.component,
      name: names.get(x.component as Key) ?? x.component,
      startedAt: x.startedAt.toISOString(),
      endedAt: x.endedAt?.toISOString() ?? null,
      seconds: Math.max(1, Math.round(((x.endedAt?.getTime() ?? now) - x.startedAt.getTime()) / 1000)),
      cause: x.cause,
    })),
    restarts: restarts.map((r) => r.at.toISOString()),
    outside: await outsideStatus(days),
  };
}

/** Ongoing incidents, for the Dashboard's attention box. */
export async function openIncidents() {
  const open = await prisma.uptimeIncident.findMany({ where: { endedAt: null }, orderBy: { startedAt: 'asc' } });
  const names = new Map(PARTS.map((p) => [p.key, p.name]));
  return open.map((x) => ({ name: names.get(x.component as Key) ?? x.component, since: x.startedAt, cause: x.cause }));
}

// ---- UptimeRobot (the outside check) -----------------------------------------------------------

interface RobotLog {
  type: number;
  datetime: number;
  duration: number;
  reason?: { detail?: string };
}

interface RobotMonitor {
  friendly_name: string;
  url: string;
  status: number;
  custom_uptime_ratio?: string;
  average_response_time?: string;
  logs?: RobotLog[];
}

let robotCache: { at: number; value: Omit<OutsideStatus, 'monitors'> & { monitors: RobotMonitor[] } } | null = null;
const ROBOT_CACHE_MS = 5 * MINUTE;

async function robotMonitors() {
  if (robotCache && Date.now() - robotCache.at < ROBOT_CACHE_MS) return robotCache.value;
  const key = process.env.UPTIMEROBOT_API_KEY;
  if (!key) return { configured: false, error: null, monitors: [] };
  let value: Omit<OutsideStatus, 'monitors'> & { monitors: RobotMonitor[] };
  try {
    const res = await fetch('https://api.uptimerobot.com/v2/getMonitors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' },
      body: new URLSearchParams({ api_key: key, format: 'json', logs: '1', logs_limit: '100', custom_uptime_ratios: '1-7-30-90', response_times: '1', response_times_limit: '1' }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json()) as { stat?: string; error?: { message?: string }; monitors?: RobotMonitor[] };
    value =
      data.stat === 'ok'
        ? { configured: true, error: null, monitors: data.monitors ?? [] }
        : { configured: true, error: `UptimeRobot refused the request${data.error?.message ? `: ${data.error.message}` : ''}. Check UPTIMEROBOT_API_KEY.`, monitors: [] };
  } catch {
    value = { configured: true, error: 'UptimeRobot did not answer. Its results will show again once it does.', monitors: [] };
  }
  robotCache = { at: Date.now(), value };
  return value;
}

const ROBOT_STATUS: Record<number, OutsideMonitor['status']> = { 0: 'paused', 1: 'unknown', 2: 'up', 8: 'down', 9: 'down' };

async function outsideStatus(days: string[]): Promise<OutsideStatus> {
  const robot = await robotMonitors();
  const now = Date.now();
  return {
    configured: robot.configured,
    error: robot.error,
    monitors: robot.monitors.map((m) => {
      const ratios = (m.custom_uptime_ratio ?? '').split('-').map((r) => (r === '' ? null : Number(r)));
      // Type 1 is a "down" period, with its length in seconds.
      // Type 98 is when the monitor started: days before it have no data.
      const startedAt = Math.min(...(m.logs ?? []).filter((l) => l.type === 98).map((l) => l.datetime * 1000), now);
      const downs = (m.logs ?? [])
        .filter((l) => l.type === 1)
        .map((l) => ({ startedAt: new Date(l.datetime * 1000).toISOString(), minutes: Math.max(1, Math.round(l.duration / 60)), reason: l.reason?.detail || 'Down' }));
      const days90 = days.map((day) => {
        const start = indiaMidnight(day);
        const down = downs.reduce((sum, d) => {
          const s = Date.parse(d.startedAt);
          return sum + overlap(start, Math.min(start + DAY_MS, now), s, s + d.minutes * MINUTE);
        }, 0);
        const downMinutes = Math.round(down / MINUTE);
        const watched = start + DAY_MS > startedAt;
        return { day, state: (!watched ? 'none' : downMinutes >= 5 ? 'major' : downMinutes > 0 ? 'minor' : 'ok') as UptimeDayState, downMinutes };
      });
      return {
        name: m.friendly_name,
        url: m.url,
        status: ROBOT_STATUS[m.status] ?? 'unknown',
        uptime: { d1: ratios[0] ?? null, d7: ratios[1] ?? null, d30: ratios[2] ?? null, d90: ratios[3] ?? null },
        avgMs: m.average_response_time ? Math.round(Number(m.average_response_time)) : null,
        downtimes: downs.slice(0, 20),
        days: days90,
      };
    }),
  };
}
