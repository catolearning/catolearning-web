import type { AssistantChange, AssistantChangeSummary, AssistantField, AssistantQuestion, AssistantStep } from '@/features/assistant/types';
import type { AssistantChange as ChangeRow } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseQuestionJson } from '@/server/mockTests';
import { FIGURE_MARK } from '@/shared/questionRules';
import { CATALOG, type Action, type Data } from './catalog';
import { resultsOf, statusOf, stepsOf, stored, type StoredStep } from './changes';

// A proposal as its approval page shows it: plain words, names instead of ids, old and new values,
// and warnings for what's hard to take back.

const PRICES = /price|amount|discount|budget|^value$/i;
const RUPEES = /price|amount|budget/i;
const ISO_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d/;
const REF = /^\{\{(\d+)\.[\w.]+\}\}$/;

export const toChangeSummary = (row: ChangeRow): AssistantChangeSummary => ({
  _id: row.id,
  summary: row.summary,
  status: statusOf(row),
  stepCount: stepsOf(row).length,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
  decidedAt: row.decidedAt?.toISOString() ?? null,
});

const words = (key: string) => {
  const text = key.replace(/^is(?=[A-Z])/, '').replace(/Ids?$/, (m) => (m === 'Ids' ? 's' : '')).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

type Names = Map<string, string>;

/** Every id in the proposal, by the name of what it points at. */
async function namesIn(values: unknown[]): Promise<Names> {
  const ids = new Set<string>();
  const collect = (value: unknown) => {
    if (typeof value === 'string') {
      // Anything that could be an id: most are cuids, but ready-made rows have ids like course_micro.
      if (/^[\w-]{6,64}$/.test(value)) ids.add(value);
    } else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  values.forEach(collect);
  if (!ids.size) return new Map();
  const where = { id: { in: [...ids] } };
  const title = { where, select: { id: true, title: true } };
  const name = { where, select: { id: true, name: true } };
  const [courses, titled, named, videos, coupons] = await Promise.all([
    prisma.course.findMany({ where, select: { id: true, courseTitle: true } }),
    Promise.all([
      prisma.bundle.findMany(title),
      prisma.mockTest.findMany(title),
      prisma.testSeries.findMany(title),
      prisma.liveSeries.findMany(title),
      prisma.liveTest.findMany(title),
      prisma.studyMaterial.findMany(title),
      prisma.libraryFile.findMany(title),
    ]),
    Promise.all([prisma.educator.findMany(name), prisma.user.findMany(name), prisma.college.findMany(name), prisma.library.findMany(name), prisma.fileCollection.findMany(name)]),
    prisma.video.findMany({ where: { OR: [where, { videoId: { in: [...ids] } }] }, select: { id: true, videoId: true, fileName: true } }),
    prisma.coupon.findMany({ where, select: { id: true, code: true } }),
  ]);
  return new Map([
    ...courses.map((c) => [c.id, c.courseTitle] as const),
    ...titled.flat().map((t) => [t.id, t.title] as const),
    ...named.flat().map((n) => [n.id, n.name || 'No name'] as const),
    ...videos.flatMap((v) => [[v.id, v.fileName] as const, ...(v.videoId ? [[v.videoId, v.fileName] as const] : [])]),
    ...coupons.map((c) => [c.id, c.code] as const),
  ]);
}

function show(key: string, value: unknown, names: Names, depth = 0): string {
  const pad = '  '.repeat(depth);
  if (value === null || value === undefined || value === '') return 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return RUPEES.test(key) ? `₹${value.toLocaleString('en-IN')}` : String(value);
  if (typeof value === 'string') {
    const ref = REF.exec(value);
    if (ref) return `(what step ${ref[1]} makes)`;
    if (ISO_TIME.test(value) && !Number.isNaN(Date.parse(value)))
      return `${new Date(value).toLocaleString('en-US', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}, India time`;
    return names.get(value) ?? value;
  }
  if (Array.isArray(value)) {
    if (!value.length) return 'None';
    return value.map((item) => (item && typeof item === 'object' ? show(key, item, names, depth) : `${pad}${show(key, item, names)}`)).join('\n');
  }
  // An object: its own name first, then what's under it, one step in. Bare ids and places say nothing.
  const entries = Object.entries(value).filter(
    ([k, v]) => !(v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && !v.length)) && !(/(^id|_id|Id|Order)$/.test(k) && !names.has(String(v)) && !REF.test(String(v)))
  );
  const [head, ...rest] = [...entries].sort(([a], [b]) => Number(/title$|name$|text$/i.test(b)) - Number(/title$|name$|text$/i.test(a)));
  if (!head) return `${pad}–`;
  const line = ([k, v]: [string, unknown], at: number): string =>
    v && typeof v === 'object' ? `${'  '.repeat(at)}${words(k)}:\n${show(k, v, names, at + 1)}` : `${'  '.repeat(at)}${words(k)}: ${show(k, v, names)}`;
  const first = typeof head[1] === 'string' ? `${pad}${show(head[0], head[1], names)}` : line(head, depth);
  return [first, ...rest.map((entry) => line(entry, depth + 1))].join('\n');
}

function questionsOf(step: StoredStep): AssistantQuestion[] {
  if (step.action !== 'import_questions' || !step.body) return [];
  const sent = step.body.questions as { answerSource: string }[];
  // Read by the importer itself, so what's shown is what would be saved.
  return parseQuestionJson(JSON.stringify({ questions: sent })).questions.map((q, i) => ({
    section: q.sectionTitle,
    text: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    workedOut: sent[i]?.answerSource !== 'answer_key',
    needsFigure: q.text.includes(FIGURE_MARK),
  }));
}

async function warningsOf(step: StoredStep, action: Action): Promise<string[]> {
  const { body, before } = step;
  const list: string[] = [];
  const changed = (key: string) => Boolean(body && key in body && (!before || !(key in before) || stored(action, key, body[key]) !== stored(action, key, before[key])));
  if (action.method === 'DELETE')
    list.push(action.name === 'reset_email_template' ? 'The wording you have now is lost.' : action.toBin ? 'Deletes it. It can be restored from the Bin for 7 days.' : 'Deletes it for good: this can’t be undone.');
  if (changed('isPublished')) {
    if (body!.isPublished) list.push('Publishes it: everyone can see it on the site.');
    else if (before?.isPublished) list.push('Takes it off the site.');
  }
  if (changed('isComingSoon') && body!.isComingSoon) list.push('Lists it on the site as coming soon.');
  if (before && Object.keys(body ?? {}).some((key) => PRICES.test(key) && changed(key))) list.push('Changes a price or an amount.');
  const own = await action.warn?.(step, before);
  if (own) list.push(own);
  return list;
}

export async function toChange(row: ChangeRow): Promise<AssistantChange> {
  const steps = stepsOf(row);
  const results = resultsOf(row);
  const names = await namesIn(steps.map((s) => [s.params, s.query, s.body, s.before]));
  const shown = await Promise.all(
    steps.map(async (step, i): Promise<AssistantStep> => {
      // An action since removed from the catalog still shows what it was.
      const action = CATALOG.get(step.action);
      const result = results[i];
      const isDelete = action?.method === 'DELETE';
      const field = (key: string, value: unknown, from: unknown): AssistantField => ({ label: words(key), from: from === undefined ? null : show(key, from, names), to: show(key, value, names) });
      const body: Data = step.action === 'import_questions' ? {} : (step.body ?? {});
      const fields = Object.keys(body)
        .filter((key) => !action || !step.before || !(key in step.before) || stored(action, key, body[key]) !== stored(action, key, step.before[key]))
        .map((key) => field(key, body[key], step.before?.[key]));
      const target = Object.entries(step.params).map(([key, value]) => (REF.test(value) ? `What step ${REF.exec(value)![1]} makes` : key === 'id' ? names.get(value) : null)).find(Boolean);
      return {
        title: action?.title ?? step.action,
        label: step.label ?? target ?? null,
        isDelete: Boolean(isDelete),
        warnings: action ? await warningsOf(step, action) : [],
        fields: [...fields, ...Object.entries(step.query).map(([key, value]) => field(key, value, undefined))],
        details: isDelete ? Object.entries(step.before ?? {}).map(([key, value]) => field(key, value, undefined)) : [],
        questions: questionsOf(step),
        result: result ? { ok: result.ok, message: result.message, link: (result.ok && result.id && action?.open?.(result.id)) || null } : null,
      };
    })
  );
  return { ...toChangeSummary(row), steps: shown };
}
