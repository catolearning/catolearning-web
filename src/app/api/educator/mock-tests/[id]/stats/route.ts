import { ApiError } from '@/api/errors';
import type { TestStats } from '@/features/tests/types';
import { prisma } from '@/server/db';
import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';
import { mockTestInclude, toMockTestSummary } from '@/server/serializers';

const BUCKETS = 10;

// How students do on one of the educator's tests, counts only (no names): attempts, average and top
// score, the spread, and the questions most get wrong, so they can fix unclear ones.
export const GET = route<{ id: string }>(
  async (req, { params, caller }): Promise<TestStats> => {
    const test = await prisma.mockTest.findFirst({ where: { id: params.id, educatorId: educatorIdFor(caller, req) }, include: mockTestInclude });
    if (!test) throw new ApiError(404, 'Mock test not found');
    const { totalMarks } = toMockTestSummary(test, false);
    const [attempts, questions] = await Promise.all([
      prisma.testAttempt.findMany({ where: { testId: test.id, submittedAt: { not: null } }, select: { userId: true, score: true, answers: true } }),
      prisma.mockQuestion.findMany({ where: { testId: test.id }, select: { id: true, text: true, correctIndex: true, position: true, sectionId: true } }),
    ]);
    const scores = attempts.map((a) => a.score ?? 0);
    const spread = Array.from({ length: BUCKETS }, () => 0);
    for (const s of scores) spread[Math.min(BUCKETS - 1, Math.max(0, Math.floor(totalMarks > 0 ? (s / totalMarks) * BUCKETS : 0)))]++;

    const answered = new Map<string, { tried: number; wrong: number }>();
    for (const a of attempts) {
      for (const [qid, choice] of Object.entries((a.answers ?? {}) as Record<string, number>)) {
        const q = questions.find((x) => x.id === qid);
        if (!q || typeof choice !== 'number') continue;
        const tally = answered.get(qid) ?? { tried: 0, wrong: 0 };
        tally.tried++;
        if (choice !== q.correctIndex) tally.wrong++;
        answered.set(qid, tally);
      }
    }
    const missed = [...answered.entries()]
      .filter(([, t]) => t.tried >= 3 && t.wrong > 0)
      .map(([qid, t]) => ({ q: questions.find((x) => x.id === qid)!, ...t }))
      .sort((a, b) => b.wrong / b.tried - a.wrong / a.tried)
      .slice(0, 5);

    return {
      attempts: attempts.length,
      students: new Set(attempts.map((a) => a.userId)).size,
      totalMarks,
      average: scores.length ? Math.round((scores.reduce((x, y) => x + y, 0) / scores.length) * 10) / 10 : null,
      top: scores.length ? Math.max(...scores) : null,
      spread,
      mostMissed: missed.map(({ q, tried, wrong }) => ({ questionId: q.id, text: q.text.slice(0, 160), wrongPercent: Math.round((wrong / tried) * 100), tried })),
    };
  },
  { roles: ['educator', 'admin'] }
);
