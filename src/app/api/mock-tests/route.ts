import type { Prisma } from '@/generated/prisma/client';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { mockTestSlug } from '@/server/mockTests';
import { withoutAdminFields } from '@/server/testReview';
import { mockTestInput } from '@/server/schemas';
import { mockTestInclude, toMockTestSummary } from '@/server/serializers';

// UGC NET mock tests. Anyone can browse the published ones; admins see drafts too.
export const GET = route(
  async (_req, { caller }) => {
    const isAdmin = isContentAdmin(caller, TEST_PAGES);
    const load = () =>
      prisma.mockTest.findMany({
        // An educator's proposed changes are a private copy: they show on the test they change, never in a list or picker.
        where: isAdmin ? { revisionOfId: null } : { isPublished: true },
        include: mockTestInclude,
        orderBy: { createdAt: 'desc' },
      });
    const rows = isAdmin ? await load() : await cachedPublic('mockTests', load);
    return rows.map((row) => toMockTestSummary(row, isAdmin));
  },
  { public: true }
);

// New tests start as drafts: publishing needs questions (PATCH checks).
// An educator's test is theirs, without the result screen's course offer (admins set that).
export const POST = route(
  async (req, { caller }) => {
    const parsed = await parseBody(req, mockTestInput);
    const input = caller?.role === 'educator' ? { ...withoutAdminFields(parsed), courseId: null, couponCode: null } : parsed;
    const row = await prisma.mockTest.create({
      data: {
        ...input,
        ...(caller?.role === 'educator' && { educatorId: caller.educatorId }),
        isPublished: false,
        slug: await mockTestSlug(input.title),
        sections: input.sections as unknown as Prisma.InputJsonValue,
      },
      include: mockTestInclude,
    });
    return toMockTestSummary(row, true);
  },
  { roles: ['admin', 'educator'] }
);
