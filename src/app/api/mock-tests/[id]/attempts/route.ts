import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { closeExpiredAttempts, orderQuestions, rankings, sectionList, totalMarks } from '@/server/mockTests';
import { toAdminAttempt } from '@/server/serializers';

type Params = { id: string };

// Everyone who has started this test, newest first, with how each attempt
// stands. Attempts whose time ran out are graded first, so nothing shows as
// "in progress" after its clock has ended.
export const GET = route<Params>(
  async (_req, { params }) => {
    const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id }, include: { questions: { select: { sectionId: true, position: true } } } });
    await closeExpiredAttempts({ testId: test.id });
    const sections = sectionList(test.sections);
    const counted = orderQuestions(test.questions, sections);
    const marks = totalMarks(sections, counted);
    const [rows, ranked] = await Promise.all([
      prisma.testAttempt.findMany({
        where: { testId: test.id },
        include: { user: { select: { id: true, name: true, email: true, image: true } } },
        orderBy: { startedAt: 'asc' },
      }),
      rankings(test.id),
    ]);
    const rankOf = new Map(ranked.map((r) => [r.attemptId, r.rank]));
    const triesSoFar = new Map<string, number>();
    const result = rows.map((row) => {
      const attemptNumber = (triesSoFar.get(row.userId) ?? 0) + 1;
      triesSoFar.set(row.userId, attemptNumber);
      return toAdminAttempt(row, { attemptNumber, rank: rankOf.get(row.id) ?? null, totalMarks: marks, questionCount: counted.length });
    });
    return result.reverse();
  },
  { roles: ['admin'] }
);
