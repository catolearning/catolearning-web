import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { ApiError } from '@/api/errors';
import { prisma } from './db';
import { mockTestSlug, sectionList } from './mockTests';

// "Duplicate" a mock test: a new draft with the same details, sections and questions, to change
// freely (next year's paper, a shorter version). Sections and questions get new ids, so attempts,
// ranks and "My mistakes" never mix the two. Question images are the same uploaded files. Attempts,
// live tests, series membership, the educator and review state stay with the original; the copy is
// the admin's.

/** The title for the Duplicate window. Proposed changes are a private working copy, not a test to copy. */
export async function mockTestDuplicateInfo(testId: string) {
  const test = await prisma.mockTest.findUnique({ where: { id: testId }, select: { title: true, revisionOfId: true } });
  if (!test) throw new ApiError(404, 'Mock test not found');
  if (test.revisionOfId) throw new ApiError(400, 'These are proposed changes to another test. Duplicate that test instead.');
  return { title: test.title };
}

/** Makes the draft copy and returns its id. */
export async function duplicateMockTest(sourceId: string, { title }: { title: string }) {
  const source = await prisma.mockTest.findUnique({ where: { id: sourceId }, include: { questions: true } });
  if (!source) throw new ApiError(404, 'Mock test not found');
  if (source.revisionOfId) throw new ApiError(400, 'These are proposed changes to another test. Duplicate that test instead.');

  // New section ids, and each question moved to its section's new id.
  const sections = sectionList(source.sections);
  const newId = new Map(sections.map((s) => [s.id, randomUUID()]));
  const slug = await mockTestSlug(title);

  const copy = await prisma.mockTest.create({
    data: {
      title,
      slug,
      description: source.description,
      instructions: source.instructions,
      durationMinutes: source.durationMinutes,
      exam: source.exam,
      courseId: source.courseId,
      couponCode: source.couponCode,
      sections: sections.map((s) => ({ ...s, id: newId.get(s.id)! })) as unknown as Prisma.InputJsonValue,
      isPublished: false,
      questions: {
        create: source.questions
          // Questions left in a deleted section aren't part of the test; leave them behind.
          .filter((q) => newId.has(q.sectionId))
          .map((q) => ({
            sectionId: newId.get(q.sectionId)!,
            position: q.position,
            text: q.text,
            imageUrl: q.imageUrl,
            imagePosition: q.imagePosition,
            options: q.options as Prisma.InputJsonValue,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
          })),
      },
    },
    select: { id: true },
  });
  return copy.id;
}
