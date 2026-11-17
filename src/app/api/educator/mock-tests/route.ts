import { prisma } from '@/server/db';
import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';
import { mockTestInclude, toMockTestSummary } from '@/server/serializers';

// The educator's own tests (not their working copies, which show on the test they change).
export const GET = route(
  async (req, { caller }) => {
    const rows = await prisma.mockTest.findMany({
      where: { educatorId: educatorIdFor(caller, req), revisionOfId: null },
      include: mockTestInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => toMockTestSummary(row, true));
  },
  { roles: ['educator', 'admin'] }
);
