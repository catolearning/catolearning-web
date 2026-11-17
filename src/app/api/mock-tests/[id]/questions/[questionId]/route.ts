import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { assertSection, optionList } from '@/server/mockTests';
import { editedQuestion, questionPatch } from '@/server/schemas';
import { toAdminQuestion } from '@/server/serializers';
import { binMockQuestion } from '@/server/bin';
import { assertTestEditor } from '@/server/testReview';

type Params = { id: string; questionId: string };

// Scores are stored at submit, so editing a question doesn't regrade past attempts.
export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    // Educators: only their own draft (testReview.ts).
    await assertTestEditor(caller, params.id);
    const input = await parseBody(req, questionPatch);
    const current = await prisma.mockQuestion.findFirst({ where: { id: params.questionId, testId: params.id } });
    if (!current) throw new ApiError(404, 'Question not found');
    // The edited question must still be complete (text or an image, and options unless the image shows them).
    editedQuestion.parse({
      text: input.text ?? current.text,
      imageUrl: input.imageUrl !== undefined ? input.imageUrl : current.imageUrl,
      options: input.options ?? optionList(current.options),
    });
    const moving = input.sectionId && input.sectionId !== current.sectionId;
    if (moving) await assertSection(params.id, input.sectionId!);
    // A question moved to another section goes to its end.
    const last = moving ? await prisma.mockQuestion.aggregate({ where: { testId: params.id, sectionId: input.sectionId }, _max: { position: true } }) : null;
    await prisma.mockQuestion.update({
      where: { id: params.questionId },
      data: {
        ...input,
        ...(input.imageUrl !== undefined && { imageUrl: input.imageUrl || null }),
        ...(last && { position: (last._max.position ?? -1) + 1 }),
      },
    });
    return toAdminQuestion(await prisma.mockQuestion.findUniqueOrThrow({ where: { id: params.questionId } }));
  },
  { roles: ['admin', 'educator'] }
);

export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    // Educators: only their own draft (testReview.ts).
    await assertTestEditor(caller, params.id);
    const question = await prisma.mockQuestion.findFirst({ where: { id: params.questionId, testId: params.id }, select: { sectionId: true } });
    if (!question) throw new ApiError(404, 'Question not found');
    const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id }, select: { isPublished: true } });
    const left = await prisma.mockQuestion.count({ where: { testId: params.id, sectionId: question.sectionId } });
    if (test.isPublished && left <= 1) throw new ApiError(409, 'A published test needs questions in every section. Unpublish it first');
    return binMockQuestion(params.questionId, caller);
  },
  { roles: ['admin', 'educator'] }
);
