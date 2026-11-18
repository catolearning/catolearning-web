import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { RemoteParams } from '@/shared/data-table/Pagination';
import * as paymentsService from '@/features/enrollments/services/payments';
import type { PaymentInput } from '@/features/enrollments/types';
import { ENROLLMENT_AFFECTED } from './enrollments';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export const usePayments = () => useQuery({ queryKey: keys.payments.list, queryFn: paymentsService.listPayments });

// The page stays on screen while the next one loads.
export const usePaymentsPage = (params: RemoteParams) =>
  useQuery({ queryKey: keys.payments.page(params), queryFn: () => paymentsService.listPaymentsPage(params), placeholderData: keepPreviousData });

export const useCreatePayment = () => useApiMutation((input: PaymentInput) => paymentsService.createPayment(input), ENROLLMENT_AFFECTED);

export const useUpdatePayment = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<PaymentInput> }) => paymentsService.updatePayment(id, input), ENROLLMENT_AFFECTED);

export const useDeletePayment = () => useApiMutation(paymentsService.deletePayment, ENROLLMENT_AFFECTED);
