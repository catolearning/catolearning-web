import 'server-only';
import { ApiError } from '@/api/errors';
import type { EducatorCourse } from '@/features/educator/types';
import { prisma } from './db';
import { pendingEditOf } from './courseReview';
import { courseInclude, libraryFileInclude, toCourse, toLibraryFile, toVideo } from './serializers';
import { courseColleagues, usableMedia } from './educatorMedia';
import { fileUsage } from './fileLibrary';
import { taughtBy } from './educatorScope';

/**
 * A course the educator teaches, for their editor: the live course (playable, with its review), any edit
 * waiting for review, and the collections its other educators can use, which they may use in it too.
 */
export async function educatorCourseOf(courseId: string, educatorId: string): Promise<EducatorCourse> {
  const row = await prisma.course.findFirst({ where: { id: courseId, ...taughtBy(educatorId) }, include: courseInclude });
  if (!row) throw new ApiError(404, 'Course not found');
  const [colleagues, usage] = await Promise.all([courseColleagues(row.id, educatorId), fileUsage()]);
  const colleagueMedia = await Promise.all(
    colleagues.map(async (c) => {
      const media = await usableMedia(c.id);
      const fileRows = await prisma.libraryFile.findMany({
        where: { id: { in: media.fileCollections.flatMap((f) => f.files.map((x) => x.id)) } },
        include: libraryFileInclude,
      });
      const fileById = new Map(fileRows.map((f) => [f.id, toLibraryFile(f, usage)]));
      return {
        educator: { _id: c.id, name: c.name },
        videoCollections: media.videoCollections.map((v) => ({ _id: v.id, name: v.name, videos: v.videos.map(toVideo) })),
        fileCollections: media.fileCollections.map((f) => ({ _id: f.id, name: f.name, files: f.files.flatMap((x) => fileById.get(x.id) ?? []) })),
      };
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
