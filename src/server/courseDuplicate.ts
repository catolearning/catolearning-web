import 'server-only';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import type { Module } from '@/features/courses/types';
import { courseSlug } from './courseSlug';
import { courseFieldsFrom, pendingEditOf } from './courseReview';
import { idList, prisma } from './db';
import { nextPosition } from './listOrder';

// "Duplicate" a course: a new draft with the same content, to change freely. Lessons point at the same
// Video and File Library items (nothing is copied on Bunny), so a lesson's own settings are the copy's,
// while a video's chapters, captions and thumbnail, and a PDF's title, stay shared, as for any two
// courses using one video. Every module, submodule and lesson gets a new id, so the two courses never
// share progress. Students, payments, ratings and the review state stay with the original.

const key = (prefix: string) => `${prefix}_${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;

/** The content with fresh ids throughout. */
export const withNewIds = (content: Module[]): Module[] =>
  content.map((mod) => ({
    ...mod,
    moduleId: key('module'),
    moduleContent: mod.moduleContent.map((sub) => ({
      ...sub,
      submoduleId: key('submodule'),
      submoduleContent: sub.submoduleContent.map((lesson) => ({ ...lesson, lessonId: key('lesson') })),
    })),
  }));

/** The test series and live series that come with a course (their `courseIds` name it). */
export async function seriesIncluding(courseId: string) {
  const [series, live] = await Promise.all([
    prisma.testSeries.findMany({ select: { id: true, title: true, courseIds: true } }),
    prisma.liveSeries.findMany({ select: { id: true, title: true, courseIds: true } }),
  ]);
  return {
    testSeries: series.filter((s) => idList(s.courseIds).includes(courseId)),
    liveSeries: live.filter((s) => idList(s.courseIds).includes(courseId)),
  };
}

type Options = {
  title: string;
  /** An admin's copy keeps the educators, price, discount and validity; an educator's is theirs alone, free until an admin prices it. */
  by: { admin: true; includeSeries: boolean } | { admin: false; educatorId: string };
};

/** Makes the draft copy and returns its id. */
export async function duplicateCourse(sourceId: string, { title, by }: Options) {
  const source = await prisma.course.findUniqueOrThrow({ where: { id: sourceId }, include: { coEducators: { orderBy: { position: 'asc' } } } });
  // An educator copies what they see in their editor: their changes waiting for review, if any.
  const pending = by.admin ? null : pendingEditOf(source.pendingEdit);
  const fields = await courseFieldsFrom({
    courseTitle: title,
    courseDescription: pending?.courseDescription ?? source.courseDescription,
    courseThumbnail: pending?.courseThumbnail ?? source.courseThumbnail,
    courseContent: withNewIds(pending?.courseContent ?? (source.courseContent as unknown as Module[])),
  });
  const slug = await courseSlug({ courseTitle: title });
  const series = by.admin && by.includeSeries ? await seriesIncluding(source.id) : null;
  // Last in the list, like any new course.
  const position = await nextPosition('course');

  return prisma.$transaction(async (tx) => {
    const copy = await tx.course.create({
      data: {
        ...fields,
        slug,
        position,
        coursePrice: by.admin ? source.coursePrice : 0,
        discount: by.admin ? source.discount : 0,
        validityMonths: by.admin ? source.validityMonths : null,
        educatorId: by.admin ? source.educatorId : by.educatorId,
      },
    });
    if (by.admin && source.coEducators.length) {
      await tx.courseCoEducator.createMany({ data: source.coEducators.map((c) => ({ courseId: copy.id, educatorId: c.educatorId, position: c.position })) });
    }
    // The copy comes with the same series, when asked: each series' course list gets it too.
    for (const s of series?.testSeries ?? []) {
      await tx.testSeries.update({ where: { id: s.id }, data: { courseIds: [...idList(s.courseIds), copy.id] as Prisma.InputJsonValue } });
    }
    for (const s of series?.liveSeries ?? []) {
      await tx.liveSeries.update({ where: { id: s.id }, data: { courseIds: [...idList(s.courseIds), copy.id] as Prisma.InputJsonValue } });
    }
    return copy.id;
  });
}
