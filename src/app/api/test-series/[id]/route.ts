import { binTestSeries } from '@/server/bin';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { testSeriesPatch } from '@/server/schemas';
import { checkTestSeries, existingCourseIds, listTestSeries } from '@/server/testSeries';

type Params = { id: string };

// By id or slug, for the series page (/mock-tests/series/<slug>) and checkout. Null when
// there's no such series or it isn't published (the frontend shows its 404).
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.testSeries.findFirst({ where: { OR: [{ id: params.id }, { slug: decodeURIComponent(params.id) }] }, select: { id: true } });
    return (row && (await listTestSeries(caller, row.id))[0]) ?? null;
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const input = await parseBody(req, testSeriesPatch);
    const current = await prisma.testSeries.findUniqueOrThrow({ where: { id: params.id } });
    await checkTestSeries(
      {
        slug: input.slug ?? current.slug,
        content: input.content ?? current.content,
        isPublished: input.isPublished ?? current.isPublished,
      },
      params.id
    );
    if (input.courseIds) input.courseIds = await existingCourseIds(input.courseIds);
    await prisma.testSeries.update({ where: { id: params.id }, data: input });
    return (await listTestSeries(caller, params.id))[0];
  },
  { roles: ['admin'] }
);

// To the Bin; its payments keep their record and link back on restore.
export const DELETE = route<Params>(async (_req, { params, caller }) => binTestSeries(params.id, caller), { roles: ['admin'] });
