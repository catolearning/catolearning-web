import { ApiError } from '@/api/errors';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { assertCanTakeTest } from '@/server/mockTestAccess';
import { isEndedLivePaper, liveReserving, startLiveAttempt } from '@/server/liveTests';
import { cachedMockTest, rememberAttempt } from '@/server/mockTestCache';
import { closeExpiredAttempts, orderQuestions, sectionList, totalMarks } from '@/server/mockTests';
import { attemptStart } from '@/server/schemas';
import { toAttemptDetail, toAttemptSummary } from '@/server/serializers';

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
// so reopening the page never restarts the clock). It answers with the whole
// exam, as GET /api/me/attempts/[id] would: a room starting together then makes
// one request each instead of two, and the exam screen opens without fetching.
export const POST = route(async (req, { caller }) => {
  const { testId, liveTestId } = await parseBody(req, attemptStart);
  const userId = caller!.id;
  if (liveTestId) {
    const live = await startLiveAttempt(caller!, liveTestId);
    if (live.open) return toAttemptDetail(live.open);
    const row = await prisma.testAttempt.create({ data: { userId, testId: live.test.id, startedAt: new Date(), deadline: live.deadline!, liveTestId } });
    rememberAttempt(row.id, row);
    return toAttemptDetail(row.id, row);
  }
  await closeExpiredAttempts({ userId, testId });
  const open = await prisma.testAttempt.findFirst({ where: { userId, testId, submittedAt: null }, select: { id: true } });
  if (open) return toAttemptDetail(open.id);
  const test = await cachedMockTest(testId);
  // A live series' paper can be retaken by its buyers once its live test has ended, published or not.
  if (!test || (!test.isPublished && !(await isEndedLivePaper(test.id)))) throw new ApiError(404, 'Mock test not found');
  // A test scheduled for a live run is kept for it, so its answers can't get out beforehand.
  const reserved = isContentAdmin(caller, TEST_PAGES) ? null : await liveReserving(test.id);
  if (reserved) throw new ApiError(409, `This test is held live (${reserved.title}). Join it from the live mock tests`);
  // A test in a published series needs that series (bought, or with a course). Only new attempts
  // are checked: a running one carries on (refunded or not) and saves never query this.
  await assertCanTakeTest(caller!, test.id);
  if (!orderQuestions(test.questions, sectionList(test.sections)).length) throw new ApiError(409, 'This test has no questions yet');
  const startedAt = new Date();
  const row = await prisma.testAttempt.create({
    data: { userId, testId, startedAt, deadline: new Date(startedAt.getTime() + test.durationMinutes * 60_000) },
  });
  rememberAttempt(row.id, row);
  return toAttemptDetail(row.id, row);
});
