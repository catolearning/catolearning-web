import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

type Params = { courseId: string; lessonId: string };

export const POST = route<Params>(
  async (_req, { params, caller }) => {
    const studentId = caller!.id;
    const { courseId, lessonId } = params;
    if (!(await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } }))) {
      throw new ApiError(403, 'Not enrolled in this course');
    }
    const existing = await prisma.progress.findUnique({ where: { studentId_courseId: { studentId, courseId } } });
    const row = !existing
      ? await prisma.progress.create({ data: { studentId, courseId, lessonCompleted: [lessonId] } })
      : existing.lessonCompleted.includes(lessonId)
        ? existing
        : await prisma.progress.update({ where: { id: existing.id }, data: { lessonCompleted: { push: lessonId } } });
    return { courseId: row.courseId, lessonCompleted: row.lessonCompleted };
  },
  { roles: ['student'] }
);
