import type { Prisma } from '@/generated/prisma/client';
import { isContentAdmin, TEST_PAGES } from '@/server/permissions';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { mockTestSlug } from '@/server/mockTests';
import { mockTestInput } from '@/server/schemas';
import { mockTestInclude, toMockTestSummary } from '@/server/serializers';

// UGC NET mock tests. Anyone can browse the published ones; admins see drafts too.
export const GET = route(
  async (_req, { caller }) => {
    const isAdmin = isContentAdmin(caller, TEST_PAGES);
    const load = () =>
      prisma.mockTest.findMany({
        where: isAdmin ? {} : { isPublished: true },
        include: mockTestInclude,
        orderBy: { createdAt: 'desc' },
      });
    const rows = isAdmin ? await load() : await cachedPublic('mockTests', load);
    return rows.map((row) => toMockTestSummary(row, isAdmin));
  },
  { public: true }
);

// New tests start as drafts: publishing needs questions (PATCH checks).
export const POST = route(
  async (req) => {
    const input = await parseBody(req, mockTestInput);
    const row = await prisma.mockTest.create({
      data: {
        ...input,
        isPublished: false,
        slug: await mockTestSlug(input.title),
        sections: input.sections as unknown as Prisma.InputJsonValue,
      },
      include: mockTestInclude,
    });
    return toMockTestSummary(row, true);
  },
  { roles: ['admin'] }
);
