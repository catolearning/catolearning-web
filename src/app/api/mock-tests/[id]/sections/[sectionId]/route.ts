import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { binMockSection } from '@/server/bin';
import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { sectionList } from '@/server/mockTests';
import { assertTestEditor } from '@/server/testReview';

type Params = { id: string; sectionId: string };

// Removes a section with questions in one step: ?moveTo=<sectionId> moves
// them (to the end of that section) first; without it the section goes to
// the Bin with its questions. An empty section is simply removed.
// A published test keeps at least one section; unpublish it to remove the last.
export const DELETE = route<Params>(
  async (req, { params, caller }) => {
    // Educators: only their own draft (testReview.ts).
    await assertTestEditor(caller, params.id);
    const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id } });
    const sections = sectionList(test.sections);
    const section = sections.find((s) => s.id === params.sectionId);
    if (!section) throw new ApiError(404, 'Section not found');
    if (test.isPublished && sections.length === 1) throw new ApiError(409, 'A published test needs a section. Unpublish it first');
    const remaining = sections.filter((s) => s.id !== section.id);
    const moveTo = searchParams(req).get('moveTo');

    if (moveTo) {
      const target = remaining.find((s) => s.id === moveTo);
      if (!target) throw new ApiError(400, 'Pick another section of this test to move the questions to');
      const questions = await prisma.mockQuestion.findMany({ where: { testId: test.id, sectionId: section.id }, orderBy: { position: 'asc' }, select: { id: true } });
      const last = await prisma.mockQuestion.aggregate({ where: { testId: test.id, sectionId: target.id }, _max: { position: true } });
      const start = (last._max.position ?? -1) + 1;
      await prisma.$transaction([
        ...questions.map((q, i) => prisma.mockQuestion.update({ where: { id: q.id }, data: { sectionId: target.id, position: start + i } })),
        prisma.mockTest.update({ where: { id: test.id }, data: { sections: remaining as unknown as Prisma.InputJsonValue } }),
      ]);
      return { moved: questions.length, to: target.title };
    }
    return binMockSection(test.id, section.id, caller);
  },
  { roles: ['admin', 'educator'] }
);
