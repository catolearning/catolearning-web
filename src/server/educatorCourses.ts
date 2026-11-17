import 'server-only';
import { ApiError } from '@/api/errors';
import type { EducatorCourse } from '@/features/educator/types';
import { prisma } from './db';
import { pendingEditOf } from './courseReview';
import { courseInclude, libraryFileInclude, toCourse, toLibraryFile, toVideo } from './serializers';
import { courseColleagues, uploadsOf } from './educatorMedia';
import { fileUsage } from './fileLibrary';
import { taughtBy } from './educatorScope';

/**
 * A course the educator teaches, for their editor: the live course (playable, with its review), any edit
 * waiting for review, and the other educators' uploads they can use in it.
 */
export async function educatorCourseOf(courseId: string, educatorId: string): Promise<EducatorCourse> {
  const row = await prisma.course.findFirst({ where: { id: courseId, ...taughtBy(educatorId) }, include: courseInclude });
  if (!row) throw new ApiError(404, 'Course not found');
  const [colleagues, usage] = await Promise.all([courseColleagues(row.id, educatorId), fileUsage()]);
  const colleagueMedia = await Promise.all(
    colleagues.map(async (c) => {
      const { videos, files } = await uploadsOf(c.id);
      const named = await prisma.libraryFile.findMany({ where: { id: { in: files.map((f) => f.id) } }, include: libraryFileInclude, orderBy: { position: 'asc' } });
      return { educator: { _id: c.id, name: c.name }, videos: videos.map(toVideo), files: named.map((f) => toLibraryFile(f, usage)) };
    })
  );
  return { course: toCourse(row, true, true), pendingEdit: pendingEditOf(row.pendingEdit), colleagueMedia };
}

/** The course row, if it's this educator's (404 otherwise, so other educators' ids aren't confirmed). */
export async function ownCourseRow(courseId: string, educatorId: string) {
  const row = await prisma.course.findFirst({ where: { id: courseId, ...taughtBy(educatorId) } });
  if (!row) throw new ApiError(404, 'Course not found');
  return row;
}
