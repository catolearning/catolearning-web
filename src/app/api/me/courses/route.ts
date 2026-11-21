import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { LIST_ORDER } from '@/server/listOrder';
import { courseInclude, toCourses } from '@/server/serializers';

// The signed-in student's own courses with all their lessons (My learning, Continue learning): every
// course they have an enrollment in, ended ones too (My learning offers to renew them), listed ones
// only, like the course list. Lessons they may no longer watch come locked, as anywhere else.
export const GET = route(async (_req, { caller }) => {
  const enrollments = await prisma.enrollment.findMany({ where: { studentId: caller!.id }, select: { courseId: true } });
  if (!enrollments.length) return [];
  const rows = await prisma.course.findMany({
    where: { id: { in: [...new Set(enrollments.map((e) => e.courseId))] }, OR: [{ isPublished: true }, { isComingSoon: true }] },
    include: courseInclude,
    orderBy: LIST_ORDER,
  });
  return toCourses(rows, caller);
});
