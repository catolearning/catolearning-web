import 'server-only';
import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';
import type { Caller } from './guard';
import { liveTimes } from './liveTests';
import { assertPublishable, mockTestSlug, sectionList } from './mockTests';

// Educators write mock tests; admins review them (like courses, src/server/courseReview.ts). An
// educator edits their own draft through the admin's test routes, which call assertTestEditor. A
// published test is never edited in place by an educator: "Make changes" makes a private working copy
// (MockTest.revisionOfId, its questions remembering their original in sourceId) that they edit and
// submit; an admin applies it to the original in place, so past attempts keep their question ids.

/** A test PATCH or POST without what stays with admins: publishing, the result screen's course offer and its coupon. */
export function withoutAdminFields<T extends { isPublished?: unknown; courseId?: unknown; couponCode?: unknown; educatorId?: unknown }>(input: T): T {
  const copy = { ...input };
  delete copy.educatorId;
  delete copy.isPublished;
  delete copy.courseId;
  delete copy.couponCode;
  return copy;
}

/** A question's content, to copy between a test and its working copy. */
const questionData = (q: Prisma.MockQuestionGetPayload<object>) => ({
  sectionId: q.sectionId,
  position: q.position,
  text: q.text,
  imageUrl: q.imageUrl,
  imagePosition: q.imagePosition,
  options: q.options as Prisma.InputJsonValue,
  correctIndex: q.correctIndex,
  explanation: q.explanation,
});

/** The test is (or will be) held as a live test that hasn't ended: nobody may change it meanwhile. */
export async function heldLive(testId: string, now = Date.now()) {
  const lives = await prisma.liveTest.findMany({ where: { testId }, select: { startsAt: true, entryMinutes: true, test: { select: { durationMinutes: true } } } });
  return lives.some((live) => now < liveTimes(live, live.test.durationMinutes).endsAt);
}

/**
 * The check for an educator calling an admin test route: only their own test, and only while it's an
 * unpublished draft (or working copy) that isn't waiting for review or held for a live test. Admins pass
 * (their staff role is checked by route()). 403 for someone else's test, as for any admin-only call.
 */
export async function assertTestEditor(caller: Caller | null, testId: string) {
  if (caller?.role === 'admin') return;
  const test = caller?.educatorId ? await prisma.mockTest.findFirst({ where: { id: testId, educatorId: caller.educatorId } }) : null;
  if (!test) throw new ApiError(403, 'Forbidden');
  if (test.isPublished) throw new ApiError(409, 'This test is published. Use Make changes in your panel; an admin reviews them before students see them.');
  if (test.review === 'submitted') throw new ApiError(409, 'This test is waiting for review. Withdraw it to make changes.');
  if (await heldLive(test.revisionOfId ?? test.id)) throw new ApiError(409, 'This test is scheduled as a live test, so it can’t change until that ends.');
}

/** The educator's working copy of their published test, made the first time they ask. */
export async function revisionFor(educatorId: string, testId: string) {
  const original = await prisma.mockTest.findFirst({ where: { id: testId, educatorId }, include: { questions: true, revision: { select: { id: true } } } });
  if (!original) throw new ApiError(404, 'Mock test not found');
  if (original.revision) return original.revision.id;
  if (!original.isPublished) throw new ApiError(400, 'This test isn’t published: edit it directly');
  if (await heldLive(original.id)) throw new ApiError(409, 'This test is scheduled as a live test, so it can’t change until that ends.');
  const slug = await mockTestSlug(`${original.title} changes`);
  const copy = await prisma.$transaction(async (tx) => {
    const row = await tx.mockTest.create({
      data: {
        title: original.title,
        slug,
        description: original.description,
        instructions: original.instructions,
        durationMinutes: original.durationMinutes,
        sections: original.sections as Prisma.InputJsonValue,
        exam: original.exam,
        isPublished: false,
        educatorId,
        revisionOfId: original.id,
      },
    });
    if (original.questions.length) {
      await tx.mockQuestion.createMany({
        data: original.questions.map((q) => ({ ...questionData(q), testId: row.id, sourceId: q.id })),
      });
    }
    return row;
  });
  return copy.id;
}

/** Puts a working copy's changes into its original in place (an admin's Apply), then deletes the copy. */
export async function applyRevision(revisionId: string) {
  const copy = await prisma.mockTest.findUnique({ where: { id: revisionId }, include: { questions: true } });
  if (!copy?.revisionOfId) throw new ApiError(400, 'This isn’t a set of proposed changes');
  if (await heldLive(copy.revisionOfId)) throw new ApiError(409, 'The test is scheduled as a live test. Apply the changes after it ends.');
  const original = await prisma.mockTest.findUniqueOrThrow({ where: { id: copy.revisionOfId }, include: { questions: { select: { id: true } } } });
  // A published test keeps every section filled (students can be taking it).
  await assertPublishable(copy.id, sectionList(copy.sections));
  const kept = new Set(copy.questions.map((q) => q.sourceId).filter((id): id is string => Boolean(id) && original.questions.some((o) => o.id === id)));
  await prisma.$transaction(async (tx) => {
    await tx.mockTest.update({
      where: { id: original.id },
      data: {
        title: copy.title,
        description: copy.description,
        instructions: copy.instructions,
        durationMinutes: copy.durationMinutes,
        sections: copy.sections as Prisma.InputJsonValue,
        review: 'none',
        reviewNote: '',
        reviewAt: null,
      },
    });
    // First the questions the educator removed (past attempts keep their stored scores), then the
    // changed ones in place and the new ones, so a new question is never caught by the removal.
    await tx.mockQuestion.deleteMany({ where: { testId: original.id, id: { notIn: [...kept] } } });
    for (const q of copy.questions) {
      if (q.sourceId && kept.has(q.sourceId)) await tx.mockQuestion.update({ where: { id: q.sourceId }, data: questionData(q) });
      else await tx.mockQuestion.create({ data: { ...questionData(q), testId: original.id } });
    }
    await tx.mockTest.delete({ where: { id: copy.id } });
  });
  return original.id;
}
