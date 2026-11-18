import { duplicateCourse, seriesIncluding } from '@/server/courseDuplicate';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { courseDuplicateInput } from '@/server/schemas';

type Params = { id: string };

// What the Duplicate window shows: the course's title, and the series it comes with (the copy can join them).
export const GET = route<Params>(
  async (_req, { params }) => {
    const course = await prisma.course.findUniqueOrThrow({ where: { id: params.id }, select: { courseTitle: true } });
    const { testSeries, liveSeries } = await seriesIncluding(params.id);
    return { courseTitle: course.courseTitle, testSeries: testSeries.map((s) => s.title), liveSeries: liveSeries.map((s) => s.title) };
  },
  { roles: ['admin'] }
);

// A new draft copy of the course (src/server/courseDuplicate.ts); the original is untouched.
export const POST = route<Params>(
  async (req, { params }) => {
    const { title, includeSeries } = await parseBody(req, courseDuplicateInput);
    return { _id: await duplicateCourse(params.id, { title, by: { admin: true, includeSeries } }) };
  },
  { roles: ['admin'] }
);
