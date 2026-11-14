import { binLiveSeries } from '@/server/bin';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { checkLiveSeries, listLiveSeries } from '@/server/liveTests';
import { liveSeriesPatch } from '@/server/schemas';
import { existingCourseIds } from '@/server/testSeries';

type Params = { id: string };

// By id or slug, for its page (/mock-tests/live-series/<slug>) and checkout. Null when there's no
// such live series or it isn't published (the frontend shows its 404).
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.liveSeries.findFirst({ where: { OR: [{ id: params.id }, { slug: decodeURIComponent(params.id) }] }, select: { id: true } });
    return (row && (await listLiveSeries(caller, row.id))[0]) ?? null;
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const input = await parseBody(req, liveSeriesPatch);
    const current = await prisma.liveSeries.findUniqueOrThrow({ where: { id: params.id } });
    await checkLiveSeries({ slug: input.slug ?? current.slug, isPublished: input.isPublished ?? current.isPublished }, params.id);
    if (input.courseIds) input.courseIds = await existingCourseIds(input.courseIds);
    await prisma.liveSeries.update({ where: { id: params.id }, data: input });
    return (await listLiveSeries(caller, params.id))[0];
  },
  { roles: ['admin'] }
);

// To the Bin; its live tests stay as one-offs, and they and its payments link back on restore.
export const DELETE = route<Params>(async (_req, { params, caller }) => binLiveSeries(params.id, caller), { roles: ['admin'] });
