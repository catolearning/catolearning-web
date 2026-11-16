import 'server-only';
import type { PaymentStatus, Prisma } from '@/generated/prisma/client';
import { coursesGrantedBy } from './bundles';
import { syncReferralReward } from './coupons';
import { grantCourses } from './validity';

// Course access follows the admin's payment records: a payment marked paid
// enrolls the student, one marked refunded takes the course away again
// (unless another paid payment covers it). Pending/failed change nothing.
export async function syncAccessForPayment(
  tx: Prisma.TransactionClient,
  payment: {
    id: string;
    studentId: string | null;
    courseId: string | null;
    bundleCourseIds?: Prisma.JsonValue | null;
    couponId: string | null;
    status: PaymentStatus;
    createdAt: Date;
  }
) {
  // A referred sale marked paid (or refunded) by an admin rewards the referrer the same way checkout does.
  await syncReferralReward(tx, payment);
  const { studentId, status } = payment;
  const courseIds = coursesGrantedBy(payment);
  if (!studentId || !courseIds.length) return;
  if (status === 'paid') {
    // Access runs for each course's validity from the payment's date.
    await grantCourses(tx, studentId, courseIds, payment.createdAt);
  } else if (status === 'refunded') {
    // A course stays if another paid payment covers it: its own, or another bundle that includes it.
    const otherPaid = await tx.payment.findMany({ where: { studentId, status: 'paid', id: { not: payment.id } }, select: { courseId: true, bundleCourseIds: true } });
    const covered = new Set(otherPaid.flatMap(coursesGrantedBy));
    const lost = courseIds.filter((id) => !covered.has(id));
    if (lost.length) await tx.enrollment.deleteMany({ where: { studentId, courseId: { in: lost } } });
  }
}
