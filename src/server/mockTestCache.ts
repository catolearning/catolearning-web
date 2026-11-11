import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';

// Exam data every student in a test reads, kept in memory so a room of
// students starting or submitting together doesn't run the same queries
// hundreds of times. Promises are cached, so concurrent misses share one query.
// Both caches expire on their own (a write this process didn't make can only
// leave them stale for seconds), and any admin write clears them at once
// (route() in guard.ts calls forgetMockTestCaches). The app runs as ONE
// process on purpose: a load test showed two processes contending for
// SQLite's single writer made exam starts 2x slower, not faster.

export type CachedMockTest = Prisma.MockTestGetPayload<{ include: { questions: true } }>;

// Short, so anything that changes a test outside route() (a migration, a script) shows within seconds.
const TEST_TTL_MS = 10_000;
const tests = new Map<string, { at: number; value: Promise<CachedMockTest | null> }>();

/** A test with all its questions (answers included: server use only). Shared object: never mutate it. */
export function cachedMockTest(id: string): Promise<CachedMockTest | null> {
  const hit = tests.get(id);
  if (hit && Date.now() - hit.at < TEST_TTL_MS) return hit.value;
  const value = prisma.mockTest.findUnique({ where: { id }, include: { questions: true } });
  tests.set(id, { at: Date.now(), value });
  value.catch(() => tests.delete(id));
  return value;
}

// ---- Ranking ----------------------------------------------------------------

/** A student's first submitted attempt at a test: the one that's ranked. */
export interface FirstAttempt {
  attemptId: string;
  userId: string;
  score: number;
  startedAt: number;
  submittedAt: number;
}

const RANK_TTL_MS = 15_000;
const firsts = new Map<string, { at: number; value: Promise<Map<string, FirstAttempt>> }>();

const toFirst = (a: { id: string; userId: string; score: number | null; startedAt: Date; submittedAt: Date | null }): FirstAttempt => ({
  attemptId: a.id,
  userId: a.userId,
  score: a.score ?? 0,
  startedAt: a.startedAt.getTime(),
  submittedAt: a.submittedAt?.getTime() ?? a.startedAt.getTime(),
});

/** Each student's first submitted attempt at the test, by user id. */
export function firstAttempts(testId: string): Promise<Map<string, FirstAttempt>> {
  const hit = firsts.get(testId);
  if (hit && Date.now() - hit.at < RANK_TTL_MS) return hit.value;
  const value = prisma.testAttempt
    .findMany({
      where: { testId, submittedAt: { not: null } },
      orderBy: { startedAt: 'asc' },
      select: { id: true, userId: true, score: true, startedAt: true, submittedAt: true },
    })
    .then((rows) => {
      const byUser = new Map<string, FirstAttempt>();
      for (const row of rows) if (!byUser.has(row.userId)) byUser.set(row.userId, toFirst(row));
      return byUser;
    });
  firsts.set(testId, { at: Date.now(), value });
  value.catch(() => firsts.delete(testId));
  return value;
}

/** After grading: the ranking takes the attempt in without re-reading every attempt. */
export function noteSubmitted(testId: string, attempt: { id: string; userId: string; score: number | null; startedAt: Date; submittedAt: Date | null }) {
  const hit = firsts.get(testId);
  if (!hit) return;
  // Chained, so it also lands in a ranking whose query was already running when this attempt was graded.
  hit.value = hit.value.then((byUser) => {
    const entry = toFirst(attempt);
    const current = byUser.get(attempt.userId);
    if (!current || entry.startedAt < current.startedAt) byUser.set(attempt.userId, entry);
    return byUser;
  });
}

// ---- Attempts -----------------------------------------------------------------

/** What never changes about an attempt once it exists: whose it is, which test, its deadline. */
export interface AttemptMeta {
  userId: string;
  testId: string;
  deadline: Date;
}

// Lets a save (the request a student makes most, every answer) skip reading
// the attempt first: it becomes a single conditional UPDATE.
const MAX_ATTEMPTS = 50_000;
const attempts = new Map<string, AttemptMeta>();

export const knownAttempt = (id: string) => attempts.get(id);

export function rememberAttempt(id: string, meta: AttemptMeta) {
  if (attempts.size >= MAX_ATTEMPTS) attempts.clear();
  attempts.set(id, { userId: meta.userId, testId: meta.testId, deadline: meta.deadline });
}

/** Drops everything cached (admins changed tests, questions or attempts). */
export function forgetMockTestCaches() {
  tests.clear();
  firsts.clear();
  attempts.clear();
}
