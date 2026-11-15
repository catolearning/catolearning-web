import { useQuery } from '@tanstack/react-query';
import * as service from '@/features/expenses/services/expenses';
import type { ExpenseInput } from '@/features/expenses/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export const useExpenses = () => useQuery({ queryKey: keys.expenses.list, queryFn: service.listExpenses });

// Revenue and campaign ad spend change elsewhere, so the totals refetch on every visit.
export const useExpenseSummary = () => useQuery({ queryKey: keys.expenses.summary, queryFn: service.getExpenseSummary, refetchOnMount: 'always' });

const AFFECTED = [keys.expenses.all];

export const useCreateExpense = () => useApiMutation((input: ExpenseInput) => service.createExpense(input), AFFECTED);

export const useUpdateExpense = () => useApiMutation(({ id, input }: { id: string; input: Partial<ExpenseInput> }) => service.updateExpense(id, input), AFFECTED);

export const useDeleteExpense = () => useApiMutation((id: string) => service.deleteExpense(id), [...AFFECTED, keys.bin.all]);

export const useImportProviderBills = () => useApiMutation(() => service.importProviderBills(), AFFECTED);
