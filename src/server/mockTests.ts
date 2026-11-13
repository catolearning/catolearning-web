import 'server-only';
import { ApiError } from '@/api/errors';
import type { Answers, SectionScore, TestComparison, TestSection } from '@/features/tests/types';
import type { Prisma } from '@/generated/prisma/client';
import { slugify } from '@/shared/lib/slug';
import { prisma } from './db';
import { cachedMockTest, firstAttempts, noteSubmitted, rememberAttempt } from './mockTestCache';

// Mock tests: the server owns the clock and the answers. A student's
// questions come without answers until the attempt is submitted, saves
// after the deadline are refused, and scores are computed once at submit.

/** Saves and submits get this long past the deadline, for a slow network at the last second. */
export const GRACE_MS = 30_000;

export const sectionList = (value: Prisma.JsonValue): TestSection[] =>
  Array.isArray(value)
    ? value.flatMap((s) => {
        if (!s || typeof s !== 'object' || Array.isArray(s)) return [];
        const { id, title, marksPerQuestion, negativeMarks } = s as Record<string, unknown>;
        return typeof id === 'string' ? [{ id, title: String(title ?? ''), marksPerQuestion: Number(marksPerQuestion) || 0, negativeMarks: Number(negativeMarks) || 0 }] : [];
      })
    : [];

export const optionList = (value: Prisma.JsonValue): string[] => (Array.isArray(value) ? value.map((v) => String(v ?? '')) : []);

export const answerMap = (value: Prisma.JsonValue): Answers =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).filter((e): e is [string, number] => Number.isInteger(e[1])))
    : {};

export const sectionScoreList = (value: Prisma.JsonValue): SectionScore[] => (Array.isArray(value) ? (value as unknown as SectionScore[]) : []);

/** Questions in exam order: by section as the test lists them, then position. */
export function orderQuestions<Q extends { sectionId: string; position: number }>(questions: Q[], sections: TestSection[]) {
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  return questions
    .filter((q) => sectionIndex.has(q.sectionId))
    .sort((a, b) => sectionIndex.get(a.sectionId)! - sectionIndex.get(b.sectionId)! || a.position - b.position);
}

export const totalMarks = (sections: TestSection[], questions: { sectionId: string }[]) =>
  sections.reduce((sum, s) => sum + s.marksPerQuestion * questions.filter((q) => q.sectionId === s.id).length, 0);

type GradableQuestion = { id: string; sectionId: string; correctIndex: number };

/** Pure: the same answers always give the same score. */
export function gradeAttempt(answers: Answers, questions: GradableQuestion[], sections: TestSection[]) {
  const sectionScores: SectionScore[] = sections.map((section) => {
    const own = questions.filter((q) => q.sectionId === section.id);
    const answered = own.filter((q) => answers[q.id] !== undefined);
    const correct = answered.filter((q) => answers[q.id] === q.correctIndex).length;
    const wrong = answered.length - correct;
    return {
      sectionId: section.id,
      score: correct * section.marksPerQuestion - wrong * section.negativeMarks,
      correct,
      wrong,
      unattempted: own.length - answered.length,
    };
  });
  const sum = (key: keyof Omit<SectionScore, 'sectionId'>) => sectionScores.reduce((total, s) => total + s[key], 0);
  return { score: sum('score'), correct: sum('correct'), wrong: sum('wrong'), unattempted: sum('unattempted'), sectionScores };
}

/** Grades and closes an attempt. A second call on a submitted attempt changes nothing. */
export async function submitAttempt(attemptId: string) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({ where: { id: attemptId } });
  if (attempt.submittedAt) return;
  // The questions (with answers) come from the in-memory copy every student in the test shares.
  const test = await cachedMockTest(attempt.testId);
  if (!test) throw new ApiError(404, 'Mock test not found');
  const result = gradeAttempt(answerMap(attempt.answers), test.questions, sectionList(test.sections));
  // A late submit (tab reopened after time ran out) counts as finished at the deadline.
  const submittedAt = new Date(Math.min(Date.now(), attempt.deadline.getTime()));
  // updateMany with submittedAt: null keeps two racing submits from grading twice.
  const { count } = await prisma.testAttempt.updateMany({
    where: { id: attemptId, submittedAt: null },
    data: { ...result, sectionScores: result.sectionScores as unknown as Prisma.InputJsonValue, submittedAt },
  });
  if (count) noteSubmitted(attempt.testId, { ...attempt, score: result.score, submittedAt });
}

export const isExpired = (attempt: { deadline: Date }) => Date.now() > attempt.deadline.getTime() + GRACE_MS;

/** The caller's attempt, auto-submitted if its time ran out while nobody was watching. 404 for other people's. */
export async function ownAttempt(attemptId: string, userId: string) {
  const attempt = await prisma.testAttempt.findUnique({ where: { id: attemptId }, select: { id: true, userId: true, testId: true, submittedAt: true, deadline: true } });
  if (!attempt || attempt.userId !== userId) throw new ApiError(404, 'Attempt not found');
  rememberAttempt(attempt.id, attempt);
  if (!attempt.submittedAt && isExpired(attempt)) await submitAttempt(attempt.id);
  return attempt;
}

/** Closes every open attempt of a test whose time is up, so lists and ranks are current. */
export async function closeExpiredAttempts(where: Prisma.TestAttemptWhereInput) {
  const expired = await prisma.testAttempt.findMany({
    where: { ...where, submittedAt: null, deadline: { lt: new Date(Date.now() - GRACE_MS) } },
    select: { id: true },
  });
  for (const { id } of expired) await submitAttempt(id);
}

// Ranks close a test's expired attempts first, at most every 10s per test:
// otherwise every submit and leaderboard view would run that query again.
const lastClosed = new Map<string, number>();
async function closeExpiredSoon(testId: string) {
  if (Date.now() - (lastClosed.get(testId) ?? 0) < 10_000) return;
  lastClosed.set(testId, Date.now());
  await closeExpiredAttempts({ testId });
}

export const timeTaken = (attempt: { startedAt: Date; submittedAt: Date | null }) =>
  attempt.submittedAt ? Math.max(0, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 1000)) : null;

export interface RankedAttempt {
  attemptId: string;
  userId: string;
  score: number;
  timeTakenSeconds: number;
  rank: number;
}

// Ranks count each student's first submitted attempt only: later attempts
// have seen the answers. Higher score first, then less time; equal on both
// share a rank.
export async function rankings(testId: string): Promise<RankedAttempt[]> {
  await closeExpiredSoon(testId);
  // Kept in memory and updated as attempts are graded (mockTestCache), so a
  // room of students submitting together doesn't re-read every attempt each time.
  const firsts = await firstAttempts(testId);
  const sorted = [...firsts.values()]
    .map((a) => ({
      attemptId: a.attemptId,
      userId: a.userId,
      score: a.score,
      timeTakenSeconds: Math.max(0, Math.round((a.submittedAt - a.startedAt) / 1000)),
      rank: 0,
    }))
    .sort((a, b) => b.score - a.score || a.timeTakenSeconds - b.timeTakenSeconds);
  sorted.forEach((entry, i) => {
    const prev = sorted[i - 1];
    entry.rank = prev && prev.score === entry.score && prev.timeTakenSeconds === entry.timeTakenSeconds ? prev.rank : i + 1;
  });
  return sorted;
}

/** Share of ranked students who scored the same or less (100 = top), like NTA's percentile. */
export const percentileOf = (ranked: RankedAttempt[], score: number) =>
  ranked.length ? Math.round((ranked.filter((r) => r.score <= score).length / ranked.length) * 10000) / 100 : 0;

// ---- Slugs ------------------------------------------------------------------

// Test URLs are /mock-tests/<slug>. Like courses, a draft's slug follows its
// title and a published test's stays put.
export async function mockTestSlug(title: string, current?: { id: string; slug: string; isPublished: boolean }) {
  if (current?.isPublished) return current.slug;
  const root = slugify(title) || 'mock-test';
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    const clash = await prisma.mockTest.findFirst({ where: { slug: candidate, ...(current && { NOT: { id: current.id } }) }, select: { id: true } });
    if (!clash) return candidate;
  }
}

export const mockTestWhere = async (idOrSlug: string) =>
  (await prisma.mockTest.findUnique({ where: { id: idOrSlug }, select: { id: true } })) ? { id: idOrSlug } : { slug: idOrSlug };

/** Publishing needs questions in every section, so a student never meets an empty one. */
export async function assertPublishable(testId: string, sections: TestSection[]) {
  if (!sections.length) throw new ApiError(400, 'Add at least one section before publishing');
  const counts = await prisma.mockQuestion.groupBy({ by: ['sectionId'], where: { testId }, _count: true });
  const empty = sections.filter((s) => !counts.some((c) => c.sectionId === s.id && c._count > 0));
  if (empty.length) throw new ApiError(400, `Add questions to ${empty.map((s) => `"${s.title}"`).join(', ')} before publishing`);
}

/** 400 unless the section belongs to this test. */
export async function assertSection(testId: string, sectionId: string) {
  const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: testId }, select: { sections: true } });
  if (!sectionList(test.sections).some((s) => s.id === sectionId)) throw new ApiError(400, 'Pick a section of this test');
}

// ---- CSV import -------------------------------------------------------------

/** RFC 4180: quoted fields may hold commas, newlines and "" for a quote. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  const endField = () => {
    row.push(field);
    field = '';
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') endField();
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      endField();
      rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) {
    endField();
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim()));
}

export const CSV_COLUMNS = ['section', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'answer', 'explanation'] as const;

export interface ParsedImport {
  questions: { sectionTitle: string; text: string; options: string[]; correctIndex: number; explanation: string }[];
  errors: { row: number; message: string }[];
}

export function parseQuestionCsv(csv: string): ParsedImport {
  const [header, ...rows] = parseCsv(csv);
  const errors: ParsedImport['errors'] = [];
  if (!header) return { questions: [], errors: [{ row: 1, message: 'The file is empty' }] };
  const names = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const missing = CSV_COLUMNS.filter((c) => c !== 'explanation' && !names.includes(c));
  if (missing.length) return { questions: [], errors: [{ row: 1, message: `Missing column(s): ${missing.join(', ')}` }] };
  const col = (cells: string[], name: string) => (cells[names.indexOf(name)] ?? '').trim();

  const questions: ParsedImport['questions'] = [];
  rows.forEach((cells, i) => {
    const row = i + 2;
    const options = ['option_a', 'option_b', 'option_c', 'option_d'].map((c) => col(cells, c));
    const answer = col(cells, 'answer').toUpperCase();
    const correctIndex = ['A', 'B', 'C', 'D', '1', '2', '3', '4'].indexOf(answer) % 4;
    const problems = [
      !col(cells, 'section') && 'no section',
      !col(cells, 'question') && 'no question text',
      options.some((o) => !o) && 'an empty option',
      !answer || correctIndex < 0 ? `answer must be A, B, C or D (got "${answer}")` : false,
    ].filter(Boolean);
    if (problems.length) errors.push({ row, message: `Row ${row}: ${problems.join(', ')}` });
    else questions.push({ sectionTitle: col(cells, 'section'), text: col(cells, 'question'), options, correctIndex, explanation: col(cells, 'explanation') });
  });
  if (!rows.length) errors.push({ row: 1, message: 'The file has a header but no questions' });
  return { questions, errors };
}

// ---- JSON import ------------------------------------------------------------
// The format the "Copy AI prompt" text asks for: { questions: [{ section,
// question, options[4], answer, explanation }] }, strings in Markdown + LaTeX.

const ANSWER_LETTERS = ['A', 'B', 'C', 'D', '1', '2', '3', '4'];
// In JSON "\frac", "\theta", "\beta" and "\rho" parse to a form feed, tab,
// backspace and carriage return, silently breaking the formula; none belong
// in question text. "\neq" or "\nu" turn into a line break inside $…$.
const BROKEN_LATEX = /[\b\f\t\v\r]/;
function brokenLatex(text: string) {
  if (BROKEN_LATEX.test(text)) return true;
  let inInline = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '$' && text[i + 1] === '$') i++;
    else if (text[i] === '$') inInline = !inInline;
    else if (text[i] === '\n' && inInline) return true;
  }
  return false;
}

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '');

export function parseQuestionJson(json: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(json.replace(/^﻿/, '').trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch (e) {
    return { questions: [], errors: [{ row: 1, message: `Not valid JSON: ${(e as Error).message}` }] };
  }
  const list = Array.isArray(data) ? data : (data as { questions?: unknown })?.questions;
  if (!Array.isArray(list) || !list.length) return { questions: [], errors: [{ row: 1, message: 'Expected { "questions": [ … ] } with at least one question' }] };

  const errors: ParsedImport['errors'] = [];
  const questions: ParsedImport['questions'] = [];
  list.forEach((item: Record<string, unknown>, i) => {
    const row = i + 1;
    const raw = item && typeof item === 'object' ? item : {};
    const options = Array.isArray(raw.options) ? raw.options.map(str) : [];
    const answer = str(raw.answer).toUpperCase().replace(/^\(?([A-D1-4])\)?\.?$/, '$1');
    const correctIndex = ANSWER_LETTERS.indexOf(answer) % 4;
    const text = str(raw.question ?? raw.text);
    const explanation = str(raw.explanation);
    const problems = [
      !str(raw.section) && 'no section',
      !text && 'no question text',
      options.length !== 4 ? `needs exactly 4 options (got ${options.length})` : options.some((o) => !o) && 'an empty option',
      correctIndex < 0 && `answer must be A, B, C or D (got "${str(raw.answer)}")`,
      [text, explanation, ...options].some(brokenLatex) && 'LaTeX backslashes must be doubled in JSON (write \\\\frac, \\\\theta)',
    ].filter(Boolean);
    if (problems.length) errors.push({ row, message: `Question ${row}: ${problems.join(', ')}` });
    else questions.push({ sectionTitle: str(raw.section), text, options, correctIndex, explanation });
  });
  return { questions, errors };
}

// "How you compare" on the result screen: averages and the top score over each student's first
// attempt (the ranked ones). Off the exam path, but cached a minute so a room reading results
// together doesn't re-read every attempt.
const COMPARISON_TTL_MS = 60_000;
const comparisons = new Map<string, { at: number; count: number; value: Promise<TestComparison | null> }>();

export function testComparison(testId: string, ranked: RankedAttempt[]): Promise<TestComparison | null> {
  // A newly ranked student (their own first submit) always counts in what they're shown.
  const hit = comparisons.get(testId);
  if (hit && hit.count === ranked.length && Date.now() - hit.at < COMPARISON_TTL_MS) return hit.value;
  const value = (async () => {
    if (!ranked.length) return null;
    const rows = await prisma.testAttempt.findMany({ where: { id: { in: ranked.map((r) => r.attemptId) } }, select: { sectionScores: true } });
    const bySection = new Map<string, { scores: number[]; correct: number; answered: number }>();
    for (const row of rows) {
      for (const s of sectionScoreList(row.sectionScores)) {
        const entry = bySection.get(s.sectionId) ?? { scores: [], correct: 0, answered: 0 };
        entry.scores.push(s.score);
        entry.correct += s.correct;
        entry.answered += s.correct + s.wrong;
        bySection.set(s.sectionId, entry);
      }
    }
    const avg = (list: number[]) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : 0);
    return {
      students: ranked.length,
      averageScore: avg(ranked.map((r) => r.score)),
      topScore: Math.max(...ranked.map((r) => r.score)),
      averageTimeSeconds: Math.round(avg(ranked.map((r) => r.timeTakenSeconds))),
      sections: [...bySection].map(([sectionId, e]) => ({
        sectionId,
        averageScore: avg(e.scores),
        topScore: Math.max(...e.scores),
        averageAccuracy: e.answered ? Math.round((e.correct / e.answered) * 100) : 0,
      })),
    };
  })();
  comparisons.set(testId, { at: Date.now(), count: ranked.length, value });
  value.catch(() => comparisons.delete(testId));
  return value;
}
