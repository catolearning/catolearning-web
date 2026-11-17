import { randomUUID } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { parseQuestionCsv, parseQuestionJson, sectionList } from '@/server/mockTests';
import { questionImportInput } from '@/server/schemas';
import { assertTestEditor } from '@/server/testReview';

type Params = { id: string };

// Bulk add questions from a CSV (Excel: Save As → CSV UTF-8) or the JSON the
// AI prompt produces (Markdown tables, LaTeX maths). All or nothing:
// any bad row and nothing is imported, so a fixed file can simply be re-sent.
// Sections are matched by title; new titles become sections worth 2 marks
// with no negative marking (the UGC NET pattern), editable afterwards.
export const POST = route<Params>(
  async (req, { params, caller }) => {
    // Educators: only their own draft (testReview.ts).
    await assertTestEditor(caller, params.id);
    const { csv, json } = await parseBody(req, questionImportInput);
    const { questions, errors } = json?.trim() ? parseQuestionJson(json) : parseQuestionCsv(csv ?? '');
    if (errors.length) return { imported: 0, errors: errors.slice(0, 50) };

    const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id } });
    const sections = sectionList(test.sections);
    const byTitle = new Map(sections.map((s) => [s.title.trim().toLowerCase(), s]));
    for (const { sectionTitle } of questions) {
      const key = sectionTitle.toLowerCase();
      if (!byTitle.has(key)) {
        const section = { id: randomUUID(), title: sectionTitle, marksPerQuestion: 2, negativeMarks: 0 };
        sections.push(section);
        byTitle.set(key, section);
      }
    }
    const last = await prisma.mockQuestion.groupBy({ by: ['sectionId'], where: { testId: test.id }, _max: { position: true } });
    const next = new Map(last.map((l) => [l.sectionId, (l._max.position ?? -1) + 1]));

    await prisma.$transaction([
      prisma.mockTest.update({ where: { id: test.id }, data: { sections: sections as unknown as Prisma.InputJsonValue } }),
      prisma.mockQuestion.createMany({
        data: questions.map(({ sectionTitle, ...q }) => {
          const sectionId = byTitle.get(sectionTitle.toLowerCase())!.id;
          const position = next.get(sectionId) ?? 0;
          next.set(sectionId, position + 1);
          return { ...q, testId: test.id, sectionId, position };
        }),
      }),
    ]);
    return { imported: questions.length, errors: [] };
  },
  { roles: ['admin', 'educator'] }
);
