import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { enrollmentAlertInput } from '@/server/schemas';

// One admin's enrollment emails: off, at once, or a daily summary, for every purchase or chosen courses.
export const PUT = route<{ userId: string }>(
  async (req, { params }) => {
    const { mode, courseIds } = await parseBody(req, enrollmentAlertInput);
    const user = await prisma.user.findUnique({ where: { id: params.userId }, select: { role: true } });
    if (user?.role !== 'admin') throw new ApiError(400, 'Only admins get enrollment emails');
    if (mode === 'off') {
      await prisma.enrollmentAlert.deleteMany({ where: { userId: params.userId } });
      return { mode, courseIds: [] };
    }
    const known = courseIds.length ? await prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true } }) : [];
    if (known.length !== new Set(courseIds).size) throw new ApiError(400, 'One of those courses no longer exists');
    await prisma.enrollmentAlert.upsert({
      where: { userId: params.userId },
      create: { userId: params.userId, mode, courseIds },
      update: { mode, courseIds },
    });
    return { mode, courseIds };
  },
  { roles: ['admin'] }
);
