import type { Expense, ExpenseInput, ExpenseSummary, ImportResult } from '@/features/expenses/types';
import type { BinReceipt } from '@/features/bin';
import { http } from '@/api/http';

export const listExpenses = () => http.get<Expense[]>('/expenses');

export const getExpenseSummary = () => http.get<ExpenseSummary>('/expenses/summary');

export const createExpense = (input: ExpenseInput) => http.post<Expense>('/expenses', input);

export const updateExpense = (id: string, input: Partial<ExpenseInput>) => http.patch<Expense>(`/expenses/${id}`, input);

export const deleteExpense = (id: string) => http.delete<BinReceipt>(`/expenses/${id}`);

export const importProviderBills = () => http.post<ImportResult>('/expenses/import', {});
