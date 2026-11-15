import 'server-only';
import type { Expense, ExpenseSummary, MonthTotals } from '@/features/expenses/types';
import type { Prisma } from '@/generated/prisma/client';
import { istDay } from './campaigns';
import { prisma } from './db';

// Expenses are days in India; months are India's calendar months, so a payment at 11 pm on the
// 31st counts in that month, not the next.

export const dayToDate = (day: string) => new Date(`${day}T00:00:00+05:30`);

export const toExpense = (row: Prisma.ExpenseGetPayload<object>): Expense => ({
  _id: row.id,
  day: istDay(row.day),
  amount: row.amount,
  category: row.category,
  vendor: row.vendor,
  paymentMethod: row.paymentMethod as Expense['paymentMethod'],
  reference: row.reference,
  note: row.note,
  source: row.source as Expense['source'],
  original:
    row.originalAmount != null && row.originalCurrency && row.exchangeRate
      ? { amount: row.originalAmount, currency: row.originalCurrency, rate: row.exchangeRate }
      : null,
  createdAt: row.createdAt.toISOString(),
});

const MONTHS = 24;

/** Money in (paid payments) and out (expenses and campaign ad spend) for the last 24 months. */
export async function expenseSummary(): Promise<ExpenseSummary> {
  const now = istDay(new Date());
  const [y, m] = now.split('-').map(Number);
  const months: string[] = [];
  for (let i = MONTHS - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const from = dayToDate(`${months[0]}-01`);
  const [payments, expenses, spends] = await Promise.all([
    prisma.payment.findMany({ where: { status: 'paid', createdAt: { gte: from } }, select: { amount: true, createdAt: true } }),
    prisma.expense.findMany({ where: { day: { gte: from } }, select: { amount: true, day: true } }),
    prisma.campaignSpend.findMany({ where: { day: { gte: from } }, select: { amount: true, day: true } }),
  ]);
  const rows = new Map<string, MonthTotals>(months.map((month) => [month, { month, revenue: 0, expenses: 0, adSpend: 0 }]));
  const add = (date: Date, key: 'revenue' | 'expenses' | 'adSpend', amount: number) => {
    const row = rows.get(istDay(date).slice(0, 7));
    if (row) row[key] += amount;
  };
  for (const p of payments) add(p.createdAt, 'revenue', p.amount);
  for (const e of expenses) add(e.day, 'expenses', e.amount);
  for (const s of spends) add(s.day, 'adSpend', s.amount);
  const round = (n: number) => Math.round(n * 100) / 100;
  return { months: [...rows.values()].map((r) => ({ ...r, revenue: round(r.revenue), expenses: round(r.expenses), adSpend: round(r.adSpend) })) };
}
