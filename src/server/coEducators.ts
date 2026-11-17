import 'server-only';
import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';

/** Makes these the course's co-educators, in this order (never its main educator; each once). */
export async function setCoEducators(tx: Prisma.TransactionClient, courseId: string, mainEducatorId: string, educatorIds: string[]) {
  const ids = [...new Set(educatorIds)].filter((id) => id !== mainEducatorId);
  if (ids.length && (await tx.educator.count({ where: { id: { in: ids } } })) !== ids.length) throw new ApiError(400, 'A co-educator no longer exists');
  await tx.courseCoEducator.deleteMany({ where: { courseId } });
  if (ids.length) await tx.courseCoEducator.createMany({ data: ids.map((educatorId, position) => ({ courseId, educatorId, position })) });
}
