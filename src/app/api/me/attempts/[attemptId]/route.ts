import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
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
// selection is sent each time; ids not in this test are dropped.
export const PATCH = route<Params>(async (req, { params, caller }) => {
  const attempt = await ownAttempt(params.attemptId, caller!.id);
  if (attempt.submittedAt || isExpired(attempt)) throw new ApiError(409, 'This attempt has already been submitted');
  const { answers, marked } = await parseBody(req, attemptSave);
  const row = await prisma.testAttempt.findUniqueOrThrow({ where: { id: attempt.id }, select: { test: { select: { questions: { select: { id: true } } } } } });
  const ids = new Set(row.test.questions.map((q) => q.id));
  const cleanAnswers = Object.fromEntries(Object.entries(answers).filter(([id]) => ids.has(id)));
  const cleanMarked = [...new Set(marked.filter((id) => ids.has(id)))];
  // submittedAt: null in the filter: a save racing a submit can't change graded answers.
  const { count } = await prisma.testAttempt.updateMany({
    where: { id: attempt.id, submittedAt: null },
    data: { answers: cleanAnswers as Prisma.InputJsonValue, marked: cleanMarked },
  });
  if (!count) throw new ApiError(409, 'This attempt has already been submitted');
});
