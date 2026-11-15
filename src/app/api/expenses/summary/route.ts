import { expenseSummary } from '@/server/expenses';
import { route } from '@/server/guard';

// Money in and out per month, for the Expenses page's totals and profit.
export const GET = route(() => expenseSummary(), { roles: ['admin'] });
