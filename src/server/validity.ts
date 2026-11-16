import 'server-only';
import type { Prisma } from '@/generated/prisma/client';

// Course validity: a course may give access for a number of months from the purchase
// (Course.validityMonths; none means no end date). Each enrollment keeps its own end
// (Enrollment.expiresAt), so editing a course's validity never shortens or extends what past
// buyers got. An ended enrollment stays as a record but opens nothing; buying again renews it.

/** Enrollments that still give access. Use it wherever access follows enrollments. */
export const activeEnrollment = (): Prisma.EnrollmentWhereInput => ({ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] });

/** When access bought at `from` ends, or null for no end date. Months are calendar months. */
export function accessEndsAt(validityMonths: number | null | undefined, from: Date): Date | null {
  if (!validityMonths) return null;
  const end = new Date(from);
  const day = end.getDate();
  end.setMonth(end.getMonth() + validityMonths);
  // 31 Jan + 1 month would roll into March; stop at the month's last day instead.
  if (end.getDate() !== day) end.setDate(0);
  return end;
}

/**
 * Enrolls a student in courses for a purchase made at `from`, each until its own validity runs out.
 * An existing enrollment is renewed: it keeps the later of its current end and the new one.
 */
export async function grantCourses(tx: Prisma.TransactionClient, studentId: string, courseIds: string[], from: Date) {
  if (!courseIds.length) return;
  const [courses, current] = await Promise.all([
    tx.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, validityMonths: true } }),
    tx.enrollment.findMany({ where: { studentId, courseId: { in: courseIds } }, select: { courseId: true, expiresAt: true } }),
  ]);
  const months = new Map(courses.map((c) => [c.id, c.validityMonths]));
  const existing = new Map(current.map((e) => [e.courseId, e.expiresAt]));
  for (const courseId of courseIds) {
    if (!months.has(courseId)) continue;
    let expiresAt = accessEndsAt(months.get(courseId), from);
    // A buyer never loses time they already have; renewing an ended enrollment counts from the new purchase.
    if (existing.has(courseId)) {
      const before = existing.get(courseId)!;
      if (before === null) continue;
      if (expiresAt && before > expiresAt) expiresAt = before;
      await tx.enrollment.update({ where: { studentId_courseId: { studentId, courseId } }, data: { expiresAt } });
    } else {
      await tx.enrollment.create({ data: { studentId, courseId, expiresAt } });
    }
  }
}
