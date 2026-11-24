import { ApiError } from '@/api/errors';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route, searchParams } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { assertPublishable, mockTestSlug, mockTestWhere, orderQuestions, sectionList } from '@/server/mockTests';
import { mockTestPatch } from '@/server/schemas';
import { mockTestInclude, toAdminQuestion, toMockTestSummary } from '@/server/serializers';
import { binMockTest } from '@/server/bin';
import { assertTestEditor, withoutAdminFields } from '@/server/testReview';

type Params = { id: string };

// A test by id or slug. Students get the summary (no questions); admins can
// ask for ?full=1 to edit the questions with their answers.
export const GET = route<Params>(
  async (req, { params, caller }) => {
    // Drafts and the questions with answers: full admins, test staff, and the educator who wrote the test.
    const load = async () => prisma.mockTest.findFirst({ where: await mockTestWhere(params.id), include: mockTestInclude });
    const fresh = isContentAdmin(caller, TEST_PAGES) || caller?.role === 'educator';
    const row = fresh ? await load() : await cachedPublic(`mockTest:${params.id}`, load);
    const isAdmin = isContentAdmin(caller, TEST_PAGES) || Boolean(row && caller?.role === 'educator' && row.educatorId === caller.educatorId);
    if (!row || (!row.isPublished && !isAdmin)) throw new ApiError(404, 'Mock test not found');
    const summary = toMockTestSummary(row, isAdmin);
    if (!isAdmin || searchParams(req).get('full') !== '1') return summary;
    const questions = await prisma.mockQuestion.findMany({ where: { testId: row.id } });
    return { ...summary, questions: orderQuestions(questions, sectionList(row.sections)).map(toAdminQuestion) };
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    await assertTestEditor(caller, params.id);
    const parsed = await parseBody(req, mockTestPatch);
    // Publishing, the result screen's course offer and its coupon stay with admins.
    const input = caller?.role === 'educator' ? withoutAdminFields(parsed) : parsed;
    const current = await prisma.mockTest.findUniqueOrThrow({ where: { id: params.id } });
    if (current.revisionOfId && parsed.isPublished) throw new ApiError(400, 'These are proposed changes to another test: apply them from the review panel instead');
    if (input.courseId && !(await prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true } })))
      throw new ApiError(400, 'That course no longer exists');
    // Giving the test to an educator (or taking it back). Their proposed changes belong to them, so
    // those are settled first; a new owner starts with no review pending.
    const reassigned = input.educatorId !== undefined && input.educatorId !== current.educatorId;
    if (reassigned) {
      if (current.revisionOfId) throw new ApiError(400, 'These are proposed changes to another test: change the educator on that test instead');
      if (await prisma.mockTest.count({ where: { revisionOfId: current.id } }))
        throw new ApiError(409, "The educator has proposed changes to this test. Apply them or send them back and let them discard them first");
      if (input.educatorId && !(await prisma.educator.findUnique({ where: { id: input.educatorId }, select: { id: true } })))
        throw new ApiError(400, 'That educator no longer exists');
    }
    const sections = input.sections ?? sectionList(current.sections);
    // A section can only go once it's empty, so no question is left without one.
    if (input.sections) {
      const kept = new Set(input.sections.map((s) => s.id));
      const stranded = await prisma.mockQuestion.count({ where: { testId: current.id, sectionId: { notIn: [...kept] } } });
      if (stranded) throw new ApiError(409, 'Move or delete the questions of a section before removing it');
    }
    if (input.isPublished ?? current.isPublished) await assertPublishable(current.id, sections);
    const willPublish = input.isPublished ?? current.isPublished;
    // Publishing an educator's submitted draft is the admin's approval: its review is done.
    const approved = !current.isPublished && willPublish;
    const row = await prisma.mockTest.update({
      where: { id: params.id },
      data: {
        ...input,
        ...((approved || reassigned) && { review: 'none', reviewNote: '', reviewAt: null }),
        sections: input.sections as unknown as Prisma.InputJsonValue | undefined,
        // The slug freezes once the test has been public (shared links keep working).
        slug: await mockTestSlug(input.title ?? current.title, { ...current, isPublished: current.isPublished || willPublish }),
      },
      include: mockTestInclude,
    });
    return toMockTestSummary(row, true);
  },
  { roles: ['admin', 'educator'] }
);

// A test students have taken takes their scores and answer reviews with it,
// so that needs ?force=1 (the admin confirmed it); otherwise unpublish it.
export const DELETE = route<Params>(
  async (req, { params, caller }) => {
    // Educators delete their own drafts (and discard proposed changes), never a published test.
    await assertTestEditor(caller, params.id);
    const attempts = await prisma.testAttempt.count({ where: { testId: params.id } });
    if (attempts && searchParams(req).get('force') !== '1') {
      throw new ApiError(409, `${attempts} attempt(s) were made on this test. Unpublish it, or delete it anyway to remove them too`);
    }
    // To the Bin with its questions and attempts, restorable for BIN_DAYS.
    return binMockTest(params.id, caller);
  },
  { roles: ['admin', 'educator'] }
);
