import { idList, prisma } from '@/server/db';
import { route } from '@/server/guard';

export const GET = route(
  async (_req, { caller }) => {
    const rows = await prisma.progress.findMany({ where: { studentId: caller!.id } });
    return rows.map(({ courseId, lessonCompleted }) => ({ courseId, lessonCompleted: idList(lessonCompleted) }));
  },
  { roles: ['student'] }
);
