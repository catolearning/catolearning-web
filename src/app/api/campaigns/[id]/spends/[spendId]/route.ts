import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// A mistyped spend entry is simply removed (it's a line on a bill, not content).
export const DELETE = route<{ id: string; spendId: string }>(
  async (_req, { params }) => {
    await prisma.campaignSpend.delete({ where: { id: params.spendId, campaignId: params.id } });
  },
  { roles: ['admin'] }
);
