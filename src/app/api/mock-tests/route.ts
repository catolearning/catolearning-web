import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { mockTestSlug } from '@/server/mockTests';
import { mockTestInput } from '@/server/schemas';
import { mockTestInclude, toMockTestSummary } from '@/server/serializers';

// UGC NET mock tests. Anyone can browse the published ones; admins see drafts too.
export const GET = route(
  async (_req, { caller }) => {
    const isAdmin = caller?.role === 'admin';
    const rows = await prisma.mockTest.findMany({
      where: isAdmin ? {} : { isPublished: true },
      include: mockTestInclude,
      orderBy: { createdAt: 'desc' },
    });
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
