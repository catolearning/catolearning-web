import { ApiError } from '@/api/errors';
import { slugify } from '@/shared/lib/slug';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { checkLiveSeries, listLiveSeries } from '@/server/liveTests';
import { liveSeriesInput } from '@/server/schemas';
import { existingCourseIds } from '@/server/testSeries';
import { nextPosition } from '@/server/listOrder';

// Live test series: visitors and students see published ones; admins every one, with buyer counts.
export const GET = route(async (_req, { caller }) => listLiveSeries(caller), { public: true });

export const POST = route(
  async (req, { caller }) => {
    const { slug: typed, ...input } = await parseBody(req, liveSeriesInput);
    const slug = typed || slugify(input.title);
    if (!slug) throw new ApiError(400, 'Type a URL for the live series: lowercase letters, numbers and dashes');
    await checkLiveSeries({ ...input, slug }, null);
    const row = await prisma.liveSeries.create({ data: { ...input, slug, position: await nextPosition('liveSeries'), courseIds: await existingCourseIds(input.courseIds) } });
    return (await listLiveSeries(caller, row.id))[0];
  },
  { roles: ['admin'] }
);
