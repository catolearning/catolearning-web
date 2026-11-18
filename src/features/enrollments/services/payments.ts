import type { PaymentPage, Payment, PaymentInput } from '@/features/enrollments/types';
import { http } from '@/api/http';
import { pageQuery, type RemoteParams } from '@/shared/data-table/Pagination';

export const listPayments = () => http.get<Payment[]>('/payments');

/** One page of the admin list, searched and filtered by the server. */
export const listPaymentsPage = (params: RemoteParams) => http.get<PaymentPage>(`/payments${pageQuery(params)}`);

export const createPayment = (input: PaymentInput) => http.post<Payment>('/payments', input);

export const updatePayment = (id: string, input: Partial<PaymentInput>) => http.patch<Payment>(`/payments/${id}`, input);

export const deletePayment = (id: string) => http.delete(`/payments/${id}`);
