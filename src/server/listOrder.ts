import 'server-only';
import { ApiError } from '@/api/errors';
import { prisma } from './db';

// Courses, test series, live test series and study materials are listed in the order admins set (Change order on
// their admin pages): `position` ascending everywhere, admin lists and the site alike. New ones go last.

export type OrderedList = 'course' | 'testSeries' | 'liveSeries' | 'studyMaterial';

/** Every list query sorts by this; ties (rows from before positions, or restored from the Bin) fall back to age. */
export const LIST_ORDER = [{ position: 'asc' as const }, { createdAt: 'asc' as const }];

const positionsOf = (list: OrderedList) =>
  list === 'course'
    ? prisma.course.findMany({ select: { id: true, position: true } })
    : list === 'testSeries'
      ? prisma.testSeries.findMany({ select: { id: true, position: true } })
      : list === 'liveSeries'
        ? prisma.liveSeries.findMany({ select: { id: true, position: true } })
        : prisma.studyMaterial.findMany({ select: { id: true, position: true } });

/** The place for a new one: after every other. */
export async function nextPosition(list: OrderedList) {
  const rows = await positionsOf(list);
  return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
}

/** Saves the whole list's order: `ids` must be every row, each once (anything else means it changed meanwhile). */
export async function saveOrder(list: OrderedList, ids: string[]) {
  const current = new Set((await positionsOf(list)).map((r) => r.id));
  if (ids.length !== current.size || new Set(ids).size !== ids.length || ids.some((id) => !current.has(id))) {
    throw new ApiError(409, 'The list changed while you were ordering it. Reload and try again');
  }
  // Plain SQL: a Prisma update would bump Course.updatedAt, which the educator editor checks to catch
  // clashing saves, so reordering would make an educator's next save look stale.
  const update = (id: string, position: number) =>
    list === 'course'
      ? prisma.$executeRaw`UPDATE "Course" SET "position" = ${position} WHERE "id" = ${id}`
      : list === 'testSeries'
        ? prisma.$executeRaw`UPDATE "TestSeries" SET "position" = ${position} WHERE "id" = ${id}`
        : list === 'liveSeries'
          ? prisma.$executeRaw`UPDATE "LiveSeries" SET "position" = ${position} WHERE "id" = ${id}`
          : prisma.$executeRaw`UPDATE "StudyMaterial" SET "position" = ${position} WHERE "id" = ${id}`;
  await prisma.$transaction(ids.map((id, position) => update(id, position)));
}
