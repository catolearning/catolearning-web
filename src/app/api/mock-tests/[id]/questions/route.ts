import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { assertSection } from '@/server/mockTests';
import { questionInput } from '@/server/schemas';
import { toAdminQuestion } from '@/server/serializers';
import { assertTestEditor } from '@/server/testReview';

type Params = { id: string };

// Adds a question at the end of its section.
export const POST = route<Params>(
  async (req, { params, caller }) => {
    // Educators: only their own draft (testReview.ts).
    await assertTestEditor(caller, params.id);
    const input = await parseBody(req, questionInput);
    await assertSection(params.id, input.sectionId);
    const last = await prisma.mockQuestion.aggregate({ where: { testId: params.id, sectionId: input.sectionId }, _max: { position: true } });
    const row = await prisma.mockQuestion.create({
      data: { ...input, imageUrl: input.imageUrl || null, testId: params.id, position: (last._max.position ?? -1) + 1 },
    });
    return toAdminQuestion(row);
  },
  { roles: ['admin', 'educator'] }
);
