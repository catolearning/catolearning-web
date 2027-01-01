import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { assistantRun } from './assistant/context';
import { prisma } from './db';
import { pageOfApi } from './permissions';

// Who changed what in the admin panel, for its Activity page. route() calls recordActivity for every
// successful admin write (never awaited, so it can't slow or break the request). It works for every
// admin route without per-route code: what was changed comes from the API path, its title from the
// request or response, and what changed from the fields sent, compared with the last change to the
// same thing. Saves to one thing by one admin within FOLD_MS (autosave while typing) fold into one row.

export const ACTIVITY_RETENTION_DAYS = 365;
const FOLD_MS = 10 * 60 * 1000;
const PRUNE_EVERY_MS = 60 * 60 * 1000;
let lastPrune = 0;

// Not changes to the platform: the admin's own student-side calls, uploads (an image is only used once
// a form saves it), the panel's own background calls, and the Claude assistant's own routes (each step
// an approved proposal runs is recorded as the change it makes).
const SKIPPED = [/^\/api\/me(\/|$)/, /^\/api\/auth(\/|$)/, /^\/api\/uploads(\/|$)/, /^\/api\/presence(\/|$)/, /^\/api\/logs(\/|$)/, /^\/api\/campaign-visits/, /^\/api\/(assistant|mcp|oauth)(\/|$)/];

/** Whether a request is an admin change worth a row (before running it, to keep a copy of its body). */
export const isAuditable = (req: Request) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  const path = new URL(req.url).pathname;
  return path.startsWith('/api/') && !SKIPPED.some((p) => p.test(path));
};

// The thing an API path is about, by its last resource segment: /api/mock-tests/:id/questions/:qid → question.
const NOUNS: Record<string, string> = {
  'view-as': 'student view',
  courses: 'course',
  bundles: 'bundle',
  libraries: 'video collection',
  videos: 'video',
  'file-collections': 'file collection',
  files: 'file',
  'mock-tests': 'mock test',
  questions: 'question',
  sections: 'section',
  'test-series': 'test series',
  'live-tests': 'live test',
  'live-series': 'live series',
  'study-materials': 'study material',
  students: 'student',
  enrollments: 'enrollment',
  educators: 'educator',
  // /api/educator/profile: an educator editing their own profile.
  profile: 'educator profile',
  colleges: 'college',
  admins: 'admin',
  'staff-roles': 'staff role',
  payments: 'payment',
  coupons: 'coupon',
  'follow-ups': 'follow-up',
  expenses: 'expense',
  campaigns: 'campaign',
  spends: 'campaign spend',
  announcements: 'announcement',
  announcement: 'home announcement',
  'home-videos': 'home page videos',
  'message-templates': 'email template',
  testimonials: 'testimonial',
  'about-page': 'About page',
  bin: 'bin item',
  tickets: 'ticket',
  comments: 'comment',
  'enrollment-alerts': 'enrollment email setting',
  captions: 'caption',
  chapters: 'chapter',
};

// A last segment that names what was done rather than a thing.
const VERBS: Record<string, string> = {
  restore: 'restored',
  move: 'moved',
  import: 'imported',
  order: 'reordered',
  reorder: 'reordered',
  bulk: 'scheduled',
  test: 'sent a test of',
  duplicate: 'duplicated',
  send: 'sent',
  remind: 'sent a reminder for',
  sync: 'synced',
  thumbnail: 'changed the thumbnail of',
  'add-students': 'added students to',
  'remove-students': 'removed students from',
  upload: 'uploaded',
  approval: 'reviewed',
  grants: 'changed who can use',
};

const looksLikeId = (s: string) => /^[a-z0-9_-]{16,}$/i.test(s) && /\d/.test(s);

function describePath(pathname: string, method: string) {
  const parts = pathname.replace(/^\/api\//, '').split('/').filter(Boolean);
  let target = 'item';
  let targetId: string | null = null;
  let verb: string | null = null;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (looksLikeId(part)) {
      targetId = part;
    } else if (NOUNS[part]) {
      target = NOUNS[part];
      targetId = null;
    } else if (i === parts.length - 1 && VERBS[part]) {
      verb = VERBS[part];
    } else if (i === 0) {
      target = part.replace(/-/g, ' ');
    }
  }
  const action = verb ?? (method === 'DELETE' ? 'deleted' : method === 'POST' ? (targetId ? 'updated' : 'created') : 'updated');
  return { target, targetId, action };
}

// Fields that say nothing about the change, or are worked out by the server.
const IGNORED = new Set(['_id', 'id', 'createdAt', 'updatedAt', 'force']);
// A coupon's code names it better than its note (label), so code comes first.
const TITLE_KEYS = ['title', 'courseTitle', 'name', 'code', 'label', 'fileName', 'subject', 'text', 'email', 'heading'];

type Value = string | number | boolean | null | { changed: string };

// What's kept of a value: short text and numbers as they are; long text, lists and objects as a
// fingerprint, enough to tell whether they changed but not worth showing.
function keep(value: unknown): Value {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string' && value.length <= 120 && !/<[a-z][\s\S]*>/i.test(value)) return value;
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return { changed: (hash >>> 0).toString(36) + ':' + text.length };
}

const same = (a: Value | undefined, b: Value) => JSON.stringify(a ?? null) === JSON.stringify(b);
const shown = (v: Value | undefined) => (v !== undefined && (v === null || typeof v !== 'object') ? v : undefined);

const asRecord = (value: unknown): Record<string, unknown> | null => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

function titleOf(...sources: (Record<string, unknown> | null)[]) {
  for (const source of sources) {
    if (!source) continue;
    for (const key of TITLE_KEYS) {
      const v = source[key];
      if (typeof v === 'string' && v.trim()) return v.trim().replace(/\s+/g, ' ').slice(0, 160);
    }
  }
  return '';
}

type Change = { field: string; from?: Value; to?: Value };

export function recordActivity(userId: string, req: Request, body: Promise<unknown>, response: Response) {
  const assistantChangeId = assistantRun()?.changeId ?? null;
  void (async () => {
    const url = new URL(req.url);
    const { target, targetId: pathId, action } = describePath(url.pathname, req.method);
    const sent = asRecord(await body.catch(() => null));
    const result = response.headers.get('content-type')?.includes('application/json') ? asRecord(await response.json().catch(() => null)) : null;
    const targetId = pathId ?? (typeof result?._id === 'string' ? result._id : null);
    const label = titleOf(result, sent);
    const page = pageOfApi(url.pathname) ?? '';

    // The fields the admin sent, against what they were after the last change to the same thing.
    const fields = Object.entries(sent ?? {}).filter(([key]) => !IGNORED.has(key));
    const fresh: Record<string, Value> = Object.fromEntries(fields.map(([key, value]) => [key, keep(value)]));
    const last = targetId
      ? await prisma.adminActivity.findFirst({ where: { target, targetId }, orderBy: { createdAt: 'desc' }, select: { id: true, userId: true, action: true, createdAt: true, changes: true, state: true, assistantChangeId: true } })
      : null;
    const before = (asRecord(last?.state) ?? {}) as Record<string, Value>;
    const known = Boolean(last);
    const changes: Change[] = fields
      .filter(([key]) => !known || !(key in before) || !same(before[key], fresh[key]))
      .map(([key]) => ({ field: key, ...(key in before ? { from: shown(before[key]) } : {}), to: shown(fresh[key]) }));
    // Saved again without changing anything (autosave): nothing to record.
    if (action === 'updated' && known && fields.length && !changes.length) return;
    // What the thing looks like now: the server's answer (it fills in defaults), then what was sent.
    const answered = Object.fromEntries(Object.entries(result ?? {}).filter(([key]) => !IGNORED.has(key)).map(([key, value]) => [key, keep(value)]));
    const state = { ...before, ...answered, ...fresh } as Prisma.InputJsonValue;

    // The same admin saving the same thing again within FOLD_MS: one row for the whole run, each
    // field going from its first value to its latest.
    if (last && action === 'updated' && last.action === 'updated' && last.userId === userId && last.assistantChangeId === assistantChangeId && Date.now() - last.createdAt.getTime() < FOLD_MS) {
      const merged = new Map<string, Change>(((last.changes as Change[] | null) ?? []).map((c) => [c.field, c]));
      for (const c of changes) merged.set(c.field, { ...c, ...(merged.has(c.field) ? { from: merged.get(c.field)!.from } : {}) });
      const kept = [...merged.values()].filter((c) => !('from' in c) || !same(c.from, (c.to ?? null) as Value));
      await prisma.adminActivity.update({
        where: { id: last.id },
        data: { createdAt: new Date(), changes: kept as unknown as Prisma.InputJsonValue, state, ...(label ? { label } : {}) },
      });
      return;
    }

    await prisma.adminActivity.create({
      data: {
        userId,
        action,
        target,
        targetId,
        label,
        page,
        method: req.method,
        path: url.pathname.slice(0, 500),
        changes: changes as unknown as Prisma.InputJsonValue,
        state,
        assistantChangeId,
      },
    });

    if (Date.now() - lastPrune > PRUNE_EVERY_MS) {
      lastPrune = Date.now();
      const cutoff = new Date(Date.now() - ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
      await prisma.adminActivity.deleteMany({ where: { createdAt: { lt: cutoff } } });
    }
  })().catch((err) => console.error('Could not record admin activity', err));
}
