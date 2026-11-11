import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedMockTest, rememberAttempt } from '@/server/mockTestCache';
import { closeExpiredAttempts, orderQuestions, sectionList, totalMarks } from '@/server/mockTests';
import { attemptStart } from '@/server/schemas';
import { toAttemptSummary } from '@/server/serializers';

// The caller's mock test attempts, newest first (history and best scores).
export const GET = route(async (_req, { caller }) => {
  await closeExpiredAttempts({ userId: caller!.id });
  const rows = await prisma.testAttempt.findMany({ where: { userId: caller!.id }, orderBy: { startedAt: 'desc' } });
  const tests = new Map(await Promise.all([...new Set(rows.map((r) => r.testId))].map(async (id) => [id, await cachedMockTest(id)] as const)));
  return rows.flatMap((row) => {
    const test = tests.get(row.testId);
    return test ? [toAttemptSummary(row, totalMarks(sectionList(test.sections), test.questions))] : [];
  });
});

// Start a test, or pick up the attempt already running (one at a time per test,
// so reopening the page never restarts the clock).
export const POST = route(async (req, { caller }) => {
  const { testId } = await parseBody(req, attemptStart);
  const userId = caller!.id;
  await closeExpiredAttempts({ userId, testId });
  const open = await prisma.testAttempt.findFirst({ where: { userId, testId, submittedAt: null }, select: { id: true } });
  if (open) return { _id: open.id };
  const test = await cachedMockTest(testId);
  if (!test?.isPublished) throw new ApiError(404, 'Mock test not found');
  if (!orderQuestions(test.questions, sectionList(test.sections)).length) throw new ApiError(409, 'This test has no questions yet');
  const startedAt = new Date();
  const row = await prisma.testAttempt.create({
    data: { userId, testId, startedAt, deadline: new Date(startedAt.getTime() + test.durationMinutes * 60_000) },
  });
  rememberAttempt(row.id, row);
  return { _id: row.id };
});
