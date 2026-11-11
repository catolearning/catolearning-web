import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedMockTest, knownAttempt } from '@/server/mockTestCache';
import { isExpired, ownAttempt } from '@/server/mockTests';
import { attemptSave } from '@/server/schemas';
import { toAttemptDetail } from '@/server/serializers';

type Params = { attemptId: string };

// The exam (no answers) while open; the result and answer review once submitted.
// An attempt whose time ran out is graded here on first read.
export const GET = route<Params>(async (_req, { params, caller }) => {
  await ownAttempt(params.attemptId, caller!.id);
  return toAttemptDetail(params.attemptId);
});

// Saves the student's answers and review marks as they go. The whole
// selection is sent each time; ids not in this test are dropped. This is the
// request a student makes most (every answer), so in the usual case it's one
// conditional UPDATE: who owns the attempt, its test and deadline come from
// memory (they never change), and only a refused update reads the attempt to
// say why (another student's, already submitted, or out of time).
export const PATCH = route<Params>(async (req, { params, caller }) => {
  const { answers, marked } = await parseBody(req, attemptSave);
  const meta = knownAttempt(params.attemptId) ?? (await ownAttempt(params.attemptId, caller!.id));
  if (meta.userId !== caller!.id) throw new ApiError(404, 'Attempt not found');
  if (isExpired(meta)) {
    // Grades it on the way (the clock ran out while the student was away).
    await ownAttempt(params.attemptId, caller!.id);
    throw new ApiError(409, 'This attempt has already been submitted');
  }
  const test = await cachedMockTest(meta.testId);
  const ids = new Set(test?.questions.map((q) => q.id));
  const cleanAnswers = Object.fromEntries(Object.entries(answers).filter(([id]) => ids.has(id)));
  const cleanMarked = [...new Set(marked.filter((id) => ids.has(id)))];
  // submittedAt: null in the filter: a save racing a submit can't change graded answers.
  const { count } = await prisma.testAttempt.updateMany({
    where: { id: params.attemptId, userId: caller!.id, submittedAt: null },
    data: { answers: cleanAnswers as Prisma.InputJsonValue, marked: cleanMarked },
  });
  if (!count) {
    await ownAttempt(params.attemptId, caller!.id);
    throw new ApiError(409, 'This attempt has already been submitted');
  }
});
