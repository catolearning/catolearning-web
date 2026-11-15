import { binExpense } from '@/server/bin';
import { prisma } from '@/server/db';
import { dayToDate, toExpense } from '@/server/expenses';
import { parseBody, route } from '@/server/guard';
import { expensePatch } from '@/server/schemas';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { day, ...input } = await parseBody(req, expensePatch);
    return toExpense(await prisma.expense.update({ where: { id: params.id }, data: { ...input, ...(day && { day: dayToDate(day) }) } }));
  },
  { roles: ['admin'] }
);

// To the Bin for 7 days.
export const DELETE = route<Params>(async (_req, { params, caller }) => binExpense(params.id, caller), { roles: ['admin'] });
