import type { PaymentInput } from '@/features/enrollments/types';
import { db, mockRequest } from '@/api/mock/db';
import { toPayment } from '@/api/mock/relations';

// Backend: GET /payments, POST /payments, PATCH /payments/:id,
// DELETE /payments/:id.

export const listPayments = () => mockRequest(() => db.all('payments').map(toPayment));

export const createPayment = (input: PaymentInput) =>
  mockRequest(() => toPayment(db.insert('payments', { ...input, currency: 'INR', createdAt: new Date().toISOString() })));

export const updatePayment = (id: string, input: Partial<PaymentInput>) => mockRequest(() => toPayment(db.update('payments', id, input)));

export const deletePayment = (id: string) => mockRequest(() => db.remove('payments', id));
