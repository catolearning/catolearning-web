import type { Payment, PaymentInput } from '@/features/enrollments/types';
import { http } from '@/api/http';

export const listPayments = () => http.get<Payment[]>('/payments');

export const createPayment = (input: PaymentInput) => http.post<Payment>('/payments', input);

export const updatePayment = (id: string, input: Partial<PaymentInput>) => http.patch<Payment>(`/payments/${id}`, input);

export const deletePayment = (id: string) => http.delete(`/payments/${id}`);
