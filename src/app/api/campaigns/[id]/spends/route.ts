import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { campaignSpendInput } from '@/server/schemas';

// Ad spend typed in by an admin; the day is stored as midnight in India.
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const { day, amount, note } = await parseBody(req, campaignSpendInput);
    const row = await prisma.campaignSpend.create({ data: { campaignId: params.id, day: new Date(`${day}T00:00:00+05:30`), amount, note } });
    return { _id: row.id, day, amount: row.amount, note: row.note };
  },
  { roles: ['admin'] }
);
