import { z } from 'zod';
import { ApiError } from '@/api/errors';
import type { AssistantStatus } from '@/features/assistant/types';
import type { AssistantChange as ChangeRow, Prisma } from '@/generated/prisma/client';
import { markerIn } from '@/server/assistant/mask';
import { adminCaller, SITE_URL } from '@/server/assistant/oauth';
import { prisma } from '@/server/db';
import type { Caller } from '@/server/guard';
import type { Action, Data, Params, StepDraft } from './catalog';
import { actionNamed, assertMay, callRoute, failureOf, loader } from './run';

// The assistant (Claude or ChatGPT) proposes; the admin decides. A proposal is a list of steps, each one of the panel's own API
// calls. Nothing runs until the same admin presses Approve while signed in on the site, and then it
// runs with the role they have at that moment.

export const MAX_STEPS = 20;
const EXPIRES_MS = 24 * 60 * 60_000;
const KEEP_MS = 90 * 24 * 60 * 60_000;
const MAX_OPEN = 50;
// A run that hasn't finished by now was cut off (a restart).
const STUCK_MS = 10 * 60_000;

export interface StoredStep extends StepDraft {
  /** What it's done to, by name. */
  label: string | null;
  /** The fields it sets (or, for a delete, the thing's plain facts) as they were when proposed. */
  before: Data | null;
}
export interface StepResult {
  ok: boolean;
  message: string;
  id: string | null;
}

export const stepsOf = (row: Pick<ChangeRow, 'steps'>) => row.steps as unknown as StoredStep[];
export const resultsOf = (row: Pick<ChangeRow, 'results'>) => row.results as unknown as StepResult[];
const json = (value: unknown) => value as Prisma.InputJsonValue;

export function statusOf(row: ChangeRow): AssistantStatus {
  if ((row.status === 'pending' || row.status === 'draft') && row.expiresAt < new Date()) return 'expired';
  if (row.status === 'running' && row.decidedAt && row.decidedAt.getTime() < Date.now() - STUCK_MS) return 'failed';
  return row.status as AssistantStatus;
}

export const changeLink = (id: string) => `${SITE_URL}/admin/assistant/changes/${id}`;

/** The caller's own proposal; anyone else's doesn't exist for them. */
export async function ownChange(id: string, userId: string) {
  const row = await prisma.assistantChange.findFirst({ where: { id, userId } });
  if (!row) throw new ApiError(404, 'There’s no such proposal of yours');
  return row;
}

// One at a time per admin, so two batches sent together can't overwrite each other.
const queues = new Map<string, Promise<unknown>>();
function inTurn<T>(userId: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(userId) ?? Promise.resolve()).then(work, work);
  queues.set(userId, next);
  void next.catch(() => null).finally(() => queues.get(userId) === next && queues.delete(userId));
  return next;
}

// ---- Values -------------------------------------------------------------------------------------

/** A step's schema field by field, under any rules wrapped around the whole. */
function shapeOf(schema: z.ZodType | undefined): Record<string, z.ZodType> | null {
  if (schema instanceof z.ZodObject) return schema.shape as Record<string, z.ZodType>;
  if (schema instanceof z.ZodPipe) return shapeOf(schema.in as z.ZodType);
  return null;
}

/** A value as the route would store it (trimmed, sanitized…), so equal things compare equal. */
export function stored(action: Action, key: string, value: unknown): string {
  const field = shapeOf(action.body)?.[key];
  const parsed = field?.safeParse(value);
  // Zod keeps a schema's own key order, so the same object always reads the same.
  return JSON.stringify(parsed?.success ? parsed.data : value) ?? 'null';
}

const plainFacts = (before: Data): Data =>
  Object.fromEntries(Object.entries(before).filter(([key, value]) => key !== '_id' && ['string', 'number', 'boolean'].includes(typeof value) && !/count$|imageUrl/i.test(key)));

const labelOf = (before: Data): string | null => {
  const student = before.student as { name?: string } | null | undefined;
  for (const value of [before.courseTitle, before.title, before.name, before.code, before.fileName, before.label, before.text, before.vendor, student?.name]) {
    if (typeof value === 'string' && value.trim()) return value.length > 120 ? `${value.slice(0, 120)}…` : value;
  }
  return null;
};

// "{{1._id}}": the _id in step 1's result, for something made earlier in the same change.
const REF = /^\{\{(\d+)\.([\w.]+)\}\}$/;

function eachRef(value: unknown, visit: (step: number) => void): void {
  if (typeof value === 'string') {
    const ref = REF.exec(value);
    if (ref) visit(Number(ref[1]));
  } else if (value && typeof value === 'object') Object.values(value).forEach((item) => eachRef(item, visit));
}

function fillRefs(value: unknown, results: unknown[]): unknown {
  if (typeof value === 'string') {
    const ref = REF.exec(value);
    if (!ref) return value;
    const found = ref[2].split('.').reduce<unknown>((at, key) => (at as Data | null)?.[key], results[Number(ref[1]) - 1]);
    if (found == null) throw new ApiError(400, `Step ${ref[1]} gave no ${ref[2]}`);
    return found;
  }
  if (Array.isArray(value)) return value.map((item) => fillRefs(item, results));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fillRefs(item, results)]));
  return value;
}

const hasRef = (value: unknown) => {
  let found = false;
  eachRef(value, () => (found = true));
  return found;
};

// ---- Proposing ----------------------------------------------------------------------------------

const zodMessage = (error: z.ZodError) => error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('. ');

/** The thing a step is about, as it is now and in the shape of the step's body. */
async function currentOf(action: Action, params: Params, caller: Caller) {
  if (!action.before || hasRef(params)) return null;
  const before = (await action.before(loader(caller), params)) as Data | null;
  if (!before) return null;
  return { before, current: action.current ? action.current(before) : before };
}

async function prepare(step: StepDraft, earlier: StoredStep[], caller: Caller): Promise<StoredStep> {
  const action = actionNamed(step.action);
  if (action.method === 'GET') throw new ApiError(400, `${step.action} only reads: use the read tool`);
  assertMay(caller, action);

  const needed = [...action.path.matchAll(/:(\w+)/g)].map((m) => m[1]);
  for (const key of needed) {
    const value = step.params[key];
    if (!value || !(REF.test(value) || /^[\w-]+$/.test(value))) throw new ApiError(400, `Needs params.${key}`);
  }
  const extra = [...Object.keys(step.params).filter((k) => !needed.includes(k)), ...Object.keys(step.query).filter((k) => !action.query?.[k])];
  if (extra.length) throw new ApiError(400, `Doesn't take ${extra.join(', ')}`);
  eachRef([step.params, step.query, step.body], (n) => {
    if (n < 1 || n > earlier.length) throw new ApiError(400, `{{${n}.…}} must point at an earlier step`);
  });

  const marker = markerIn([step.params, step.query, step.body]);
  if (marker) throw new ApiError(400, `It contains "${marker}", which stands for something you can't see: saving it would overwrite the real text. Leave that field out, or read the item on its own for the full text`);

  const now = await currentOf(action, step.params, caller);
  if (action.before && action.name !== 'announce_course' && !hasRef(step.params) && !now) throw new ApiError(404, 'There’s no such item');

  let body = step.body;
  if (!action.body) {
    if (body && Object.keys(body).length) throw new ApiError(400, 'Doesn’t take a body');
    body = null;
  } else {
    const shape = shapeOf(action.body);
    const unknown = shape ? Object.keys(body ?? {}).filter((key) => !(key in shape)) : [];
    if (unknown.length) throw new ApiError(400, `Doesn't have the field${unknown.length > 1 ? 's' : ''} ${unknown.join(', ')}. See describe_action`);
    // Saves that replace the whole record keep what Claude didn't mention.
    if (action.replaces && shape && now) body = { ...Object.fromEntries(Object.keys(shape).filter((k) => now.current[k] !== undefined).map((k) => [k, now.current[k]])), ...body };
    const parsed = action.body.safeParse(body ?? {});
    if (!parsed.success) throw new ApiError(400, zodMessage(parsed.error));
    body ??= {};
  }

  const draft: StepDraft = { ...step, body };
  const problems = (await action.check?.(draft, loader(caller), earlier)) ?? [];
  if (problems.length) throw new ApiError(400, problems.slice(0, 20).join('. '));

  let before: Data | null = null;
  if (now && action.method === 'DELETE') before = plainFacts(now.before);
  else if (now && body) {
    before = Object.fromEntries(Object.keys(body).filter((key) => now.current[key] !== undefined).map((key) => [key, now.current[key]]));
    const isEdit = action.method !== 'POST' && Object.keys(before).length === Object.keys(body).length;
    if (isEdit && Object.keys(body).every((key) => stored(action, key, body[key]) === stored(action, key, before![key]))) throw new ApiError(400, 'Nothing would change: it’s already like that');
  }
  return { ...draft, label: now ? labelOf(now.before) : null, before };
}

export interface Proposal {
  summary?: string;
  steps: StepDraft[];
  changeId?: string;
  complete: boolean;
  expectedQuestions?: number;
}

const questionCount = (steps: StepDraft[]) => steps.reduce((n, s) => n + (s.action === 'import_questions' ? (s.body?.questions as unknown[]).length : 0), 0);

export const propose = (proposal: Proposal, caller: Caller) =>
  inTurn(caller.id, async () => {
    const existing = proposal.changeId ? await ownChange(proposal.changeId, caller.id) : null;
    if (existing && statusOf(existing) !== 'draft') throw new ApiError(409, 'That proposal is already complete. Make a new one');
    if (!existing && !proposal.summary?.trim()) throw new ApiError(400, 'Give the change a summary');
    if (!existing && !proposal.steps.length) throw new ApiError(400, 'Give the change at least one step');

    const steps = existing ? stepsOf(existing) : [];
    if (steps.length + proposal.steps.length > MAX_STEPS) throw new ApiError(400, `A change has at most ${MAX_STEPS} steps`);
    for (const step of proposal.steps) {
      try {
        steps.push(await prepare(step, steps, caller));
      } catch (error) {
        if (error instanceof ApiError) throw new ApiError(error.status, `Nothing was saved. Step ${steps.length + 1} (${step.action}): ${error.message}`);
        throw error;
      }
    }

    const questions = questionCount(steps);
    if (proposal.complete && questions && proposal.expectedQuestions !== questions)
      throw new ApiError(
        400,
        `Nothing was saved. ${proposal.expectedQuestions === undefined ? 'Say how many questions there should be in all (expectedQuestions)' : `You expect ${proposal.expectedQuestions} questions`}, and the change has ${questions}. Check none were missed or sent twice`
      );

    const data = { steps: json(steps), status: proposal.complete ? 'pending' : 'draft', expiresAt: new Date(Date.now() + EXPIRES_MS), ...(proposal.summary?.trim() && { summary: proposal.summary.trim().slice(0, 300) }) };
    if (existing) {
      const saved = await prisma.assistantChange.updateMany({ where: { id: existing.id, status: 'draft' }, data });
      if (!saved.count) throw new ApiError(409, 'That proposal is already complete or was rejected. Make a new one');
      return { id: existing.id, questions, steps: steps.length };
    }
    await prisma.assistantChange.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_MS) } } });
    const open = await prisma.assistantChange.count({ where: { userId: caller.id, status: { in: ['pending', 'draft'] }, expiresAt: { gt: new Date() } } });
    if (open >= MAX_OPEN) throw new ApiError(429, 'Too many proposals are waiting. The admin should approve or reject some first');
    const row = await prisma.assistantChange.create({ data: { ...data, summary: proposal.summary!.trim().slice(0, 300), userId: caller.id } });
    return { id: row.id, questions, steps: steps.length };
  });

// ---- Deciding -----------------------------------------------------------------------------------

/** Why the change can't go ahead as proposed, or null: what it touches must still be as it was shown. */
async function outdated(steps: StoredStep[], caller: Caller): Promise<string | null> {
  for (const [i, step] of steps.entries()) {
    const action = actionNamed(step.action);
    assertMay(caller, action);
    if (!step.before) continue;
    const now = await currentOf(action, step.params, caller);
    const name = step.label ? `“${step.label}”` : `The item in step ${i + 1}`;
    if (!now) return `${name} no longer exists.`;
    const current = action.method === 'DELETE' ? plainFacts(now.before) : now.current;
    if (Object.keys(step.before).some((key) => stored(action, key, step.before![key]) !== stored(action, key, current[key]))) return `${name} changed after this was proposed.`;
  }
  return null;
}

/** Runs a proposal the admin just approved: in order, stopping at the first failure. */
export async function approve(id: string, userId: string) {
  const row = await ownChange(id, userId);
  const status = statusOf(row);
  if (status === 'expired') throw new ApiError(409, 'This proposal is more than a day old. Ask the assistant to propose it again');
  if (status !== 'pending') throw new ApiError(409, status === 'draft' ? 'The assistant hasn’t finished this proposal yet' : 'This proposal was already decided');
  const caller = await adminCaller(userId);
  if (!caller) throw new ApiError(403, 'Forbidden');

  const steps = stepsOf(row);
  const problem = await outdated(steps, caller);
  if (problem) throw new ApiError(409, `${problem} Nothing was done. Reject this and ask the assistant to propose it again`);

  // Claimed once: a double tap, or another tab, finds it already running. The steps must be the ones
  // just checked (they can't change once a proposal is complete).
  const claimed = await prisma.assistantChange.updateMany({ where: { id, userId, status: 'pending' }, data: { status: 'running', decidedAt: new Date() } });
  if (!claimed.count) throw new ApiError(409, 'This proposal was already decided');

  const results: StepResult[] = [];
  const replies: unknown[] = [];
  let ok = true;
  for (const step of steps) {
    const action = actionNamed(step.action);
    let failure: string | null;
    let data: unknown = null;
    try {
      const body = step.body && (fillRefs(step.body, replies) as Data);
      const reply = await callRoute(caller, action, { params: fillRefs(step.params, replies) as Params, query: step.query, body: body && (action.toBody?.(body) ?? body), changeId: id });
      failure = failureOf(reply);
      data = reply.data;
    } catch (error) {
      if (!(error instanceof ApiError)) console.error(error);
      failure = error instanceof ApiError ? error.message : 'Something went wrong on the server';
    }
    replies.push(data);
    const madeId = (data as { _id?: unknown } | null)?._id;
    const params = failure ? {} : (fillRefs(step.params, replies) as Params);
    results.push({ ok: !failure, message: failure ?? 'Done', id: typeof madeId === 'string' ? madeId : (params.id ?? null) });
    ok = !failure;
    await prisma.assistantChange.update({ where: { id }, data: { results: json(results) } });
    if (!ok) break;
  }
  await prisma.assistantChange.update({ where: { id }, data: { status: ok ? 'done' : 'failed' } });
}

export async function reject(id: string, userId: string) {
  await ownChange(id, userId);
  const done = await prisma.assistantChange.updateMany({ where: { id, userId, status: { in: ['pending', 'draft'] } }, data: { status: 'rejected', decidedAt: new Date() } });
  if (!done.count) throw new ApiError(409, 'This proposal was already decided');
}
