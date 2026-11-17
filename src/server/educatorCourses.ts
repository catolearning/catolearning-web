import 'server-only';
import { ApiError } from '@/api/errors';
import type { EducatorCourse } from '@/features/educator/types';
import { prisma } from './db';
import { pendingEditOf } from './courseReview';
import { courseInclude, toCourse } from './serializers';

/** One of the educator's own courses for their editor: the live course (playable, with its review) and any edit waiting for review. */
export async function educatorCourseOf(courseId: string, educatorId: string): Promise<EducatorCourse> {
  const row = await prisma.course.findFirst({ where: { id: courseId, educatorId }, include: courseInclude });
  if (!row) throw new ApiError(404, 'Course not found');
  return { course: toCourse(row, true, true), pendingEdit: pendingEditOf(row.pendingEdit) };
}

/** The course row, if it's this educator's (404 otherwise, so other educators' ids aren't confirmed). */
export async function ownCourseRow(courseId: string, educatorId: string) {
  const row = await prisma.course.findFirst({ where: { id: courseId, educatorId } });
  if (!row) throw new ApiError(404, 'Course not found');
  return row;
}
