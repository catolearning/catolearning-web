import { prisma } from '@/server/db';
import { dayToDate, toExpense } from '@/server/expenses';
import { parseBody, route } from '@/server/guard';
import { expenseInput } from '@/server/schemas';

// Every recorded expense, newest first.
export const GET = route(async () => (await prisma.expense.findMany({ orderBy: [{ day: 'desc' }, { createdAt: 'desc' }] })).map(toExpense), { roles: ['admin'] });

export const POST = route(
  async (req) => {
    const { day, ...input } = await parseBody(req, expenseInput);
    return toExpense(await prisma.expense.create({ data: { ...input, day: dayToDate(day) } }));
  },
  { roles: ['admin'] }
);
