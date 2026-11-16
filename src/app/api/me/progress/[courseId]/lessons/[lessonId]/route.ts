import { ApiError } from '@/api/errors';
import { idList, prisma } from '@/server/db';
import { route } from '@/server/guard';
import { activeEnrollment } from '@/server/validity';

type Params = { courseId: string; lessonId: string };

async function requireEnrollment(studentId: string, courseId: string) {
  if (!(await prisma.enrollment.findFirst({ where: { studentId, courseId, ...activeEnrollment() } }))) {
    throw new ApiError(403, 'Your access to this course has ended or you are not enrolled');
  }
}

// Marks a lesson watched (the player also calls this itself at 90% watched).
export const POST = route<Params>(
  async (_req, { params, caller }) => {
    const studentId = caller!.id;
    const { courseId, lessonId } = params;
    await requireEnrollment(studentId, courseId);
    const existing = await prisma.progress.findUnique({ where: { studentId_courseId: { studentId, courseId } } });
    const completed = idList(existing?.lessonCompleted ?? []);
    const row = !existing
      ? await prisma.progress.create({ data: { studentId, courseId, lessonCompleted: [lessonId] } })
      : completed.includes(lessonId)
        ? existing
        : await prisma.progress.update({ where: { id: existing.id }, data: { lessonCompleted: [...completed, lessonId] } });
    return { courseId: row.courseId, lessonCompleted: idList(row.lessonCompleted) };
  },
  { roles: ['student'] }
);

// Un-marks it, from the tick in the player's course contents.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    const studentId = caller!.id;
    const { courseId, lessonId } = params;
    await requireEnrollment(studentId, courseId);
    const existing = await prisma.progress.findUnique({ where: { studentId_courseId: { studentId, courseId } } });
    const completed = idList(existing?.lessonCompleted ?? []);
    const row =
      existing && completed.includes(lessonId)
        ? await prisma.progress.update({ where: { id: existing.id }, data: { lessonCompleted: completed.filter((id) => id !== lessonId) } })
        : existing;
    return { courseId, lessonCompleted: idList(row?.lessonCompleted ?? []) };
  },
  { roles: ['student'] }
);
