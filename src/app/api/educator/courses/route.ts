import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorCourseInput } from '@/server/schemas';
import { courseSlug } from '@/server/courseSlug';
import { assertApprovedMedia, assertEducatorMedia, courseFieldsFrom } from '@/server/courseReview';
import { educatorIdFor } from '@/server/educatorScope';
import { usableMediaIds } from '@/server/educatorMedia';
import { educatorCourseOf } from '@/server/educatorCourses';
import { nextPosition } from '@/server/listOrder';

// An educator starts a course: a draft of theirs, free until an admin prices and publishes it.
export const POST = route(
  async (req, { caller }) => {
    const educatorId = educatorIdFor(caller, req);
    const input = await parseBody(req, educatorCourseInput);
    // A new course may use only the approved items in collections the educator can see.
    assertEducatorMedia(input.courseContent, await usableMediaIds(educatorId));
    await assertApprovedMedia(input.courseContent);
    const slug = await courseSlug({ courseTitle: input.courseTitle });
    const row = await prisma.course.create({ data: { ...(await courseFieldsFrom(input)), slug, coursePrice: 0, educatorId, position: await nextPosition('course') } });
    return educatorCourseOf(row.id, educatorId);
  },
  { roles: ['educator'] }
);
