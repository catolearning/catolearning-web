import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { sectionList } from '@/server/mockTests';
import { questionOrderInput } from '@/server/schemas';
import { assertTestEditor } from '@/server/testReview';

type Params = { id: string };

// The editor sends every question in its new order (drag and drop, or moved
// to another section); positions are renumbered per section.
export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    // Educators: only their own draft (testReview.ts).
    await assertTestEditor(caller, params.id);
    const { order } = await parseBody(req, questionOrderInput);
    const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id }, select: { sections: true } });
    const sectionIds = new Set(sectionList(test.sections).map((s) => s.id));
    const existing = new Set((await prisma.mockQuestion.findMany({ where: { testId: params.id }, select: { id: true } })).map((q) => q.id));
    if (order.length !== existing.size || order.some((q) => !existing.has(q.id))) throw new ApiError(409, 'The question list changed. Reload and try again');
    if (order.some((q) => !sectionIds.has(q.sectionId))) throw new ApiError(400, 'Pick a section of this test');
    const next = new Map<string, number>();
    await prisma.$transaction(
      order.map(({ id, sectionId }) => {
        const position = next.get(sectionId) ?? 0;
        next.set(sectionId, position + 1);
        return prisma.mockQuestion.update({ where: { id }, data: { sectionId, position } });
      }),
    );
  },
  { roles: ['admin', 'educator'] }
);
