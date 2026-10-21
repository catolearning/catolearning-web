import 'server-only';
import type { PaymentStatus, Prisma } from '@/generated/prisma/client';

// Course access follows the admin's payment records: a payment marked paid
// enrolls the student, one marked refunded takes the course away again
// (unless another paid payment covers it). Pending/failed change nothing.
export async function syncAccessForPayment(
  tx: Prisma.TransactionClient,
  payment: { studentId: string | null; courseId: string | null; status: PaymentStatus }
) {
  const { studentId, courseId, status } = payment;
  if (!studentId || !courseId) return;
  const pair = { studentId_courseId: { studentId, courseId } };
  if (status === 'paid') {
    await tx.enrollment.upsert({ where: pair, create: { studentId, courseId }, update: {} });
  } else if (status === 'refunded') {
    const stillPaid = await tx.payment.count({ where: { studentId, courseId, status: 'paid' } });
    if (!stillPaid) await tx.enrollment.deleteMany({ where: { studentId, courseId } });
  }
}
