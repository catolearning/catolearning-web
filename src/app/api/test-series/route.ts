import { ApiError } from '@/api/errors';
import { slugify } from '@/shared/lib/slug';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { testSeriesInput } from '@/server/schemas';
import { checkTestSeries, existingCourseIds, listTestSeries } from '@/server/testSeries';
import { nextPosition } from '@/server/listOrder';

// Visitors and students see published series; admins see every one.
export const GET = route(async (_req, { caller }) => listTestSeries(caller), { public: true });

export const POST = route(
  async (req, { caller }) => {
    const { slug: typed, ...input } = await parseBody(req, testSeriesInput);
    const slug = typed || slugify(input.title);
    if (!slug) throw new ApiError(400, 'Type a URL for the series: lowercase letters, numbers and dashes');
    await checkTestSeries({ ...input, slug }, null);
    const row = await prisma.testSeries.create({ data: { ...input, slug, position: await nextPosition('testSeries'), courseIds: await existingCourseIds(input.courseIds) } });
    return (await listTestSeries(caller, row.id))[0];
  },
  { roles: ['admin'] }
);
