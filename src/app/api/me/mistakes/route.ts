import type { Mistake } from '@/features/tests/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { cachedMockTest } from '@/server/mockTestCache';
import { answerMap, orderQuestions, sectionList } from '@/server/mockTests';
import { toReviewQuestion } from '@/server/serializers';

/** At most this many come back, newest first. */
const LIMIT = 500;

// "My mistakes": every question the caller last answered wrong, from submitted attempts only
// (their answers are already shown in those results). A question answered again later counts by
// the later answer, so getting it right takes it off the list; skipped ones aren't mistakes.
export const GET = route(async (_req, { caller }) => {
  const rows = await prisma.testAttempt.findMany({
    where: { userId: caller!.id, submittedAt: { not: null } },
    orderBy: { submittedAt: 'desc' },
    select: { testId: true, answers: true, submittedAt: true },
  });
  const latest = new Map<string, { chosen: number; at: Date; testId: string }>();
  for (const row of rows) {
    for (const [questionId, chosen] of Object.entries(answerMap(row.answers))) {
      if (!latest.has(questionId)) latest.set(questionId, { chosen, at: row.submittedAt!, testId: row.testId });
    }
  }

  const mistakes: Mistake[] = [];
  for (const testId of [...new Set(rows.map((r) => r.testId))]) {
    const test = await cachedMockTest(testId);
    if (!test) continue;
    const sections = sectionList(test.sections);
    for (const q of orderQuestions(test.questions, sections)) {
      const answer = latest.get(q.id);
      if (!answer || answer.testId !== testId || answer.chosen === q.correctIndex) continue;
      mistakes.push({
        question: toReviewQuestion(q, { [q.id]: answer.chosen }),
        test: { _id: test.id, title: test.title, slug: test.slug },
        sectionTitle: sections.find((s) => s.id === q.sectionId)?.title ?? '',
        answeredAt: answer.at.toISOString(),
      });
    }
  }
  return mistakes.sort((a, b) => b.answeredAt.localeCompare(a.answeredAt)).slice(0, LIMIT);
});
