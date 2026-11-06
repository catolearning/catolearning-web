import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { logWhere, RANGE_HOURS } from '@/server/logQuery';

// Request counts over time for the chart: hourly for 24h, 6-hourly for 7d.
export const GET = route(
  async (req) => {
    const params = searchParams(req);
    const range = params.get('range') === '7d' ? '7d' : '24h';
    const stepHours = range === '7d' ? 6 : 1;
    const step = stepHours * 60 * 60 * 1000;
    const bucketCount = RANGE_HOURS[range] / stepHours;
    // Buckets end at the current (partial) one, aligned to whole hours in the viewer's time zone.
    const tz = Math.max(-840, Math.min(840, Number(params.get('tz')) || 0)) * 60 * 1000;
    const lastStart = Math.floor((Date.now() + tz) / step) * step - tz;
    const firstStart = lastStart - (bucketCount - 1) * step;
    const buckets = Array.from({ length: bucketCount }, (_, i) => ({ start: new Date(firstStart + i * step).toISOString(), total: 0, errors: 0 }));

    const rows = await prisma.log.findMany({ where: logWhere(params), select: { createdAt: true, level: true } });
    for (const row of rows) {
      const bucket = buckets[Math.floor((row.createdAt.getTime() - firstStart) / step)];
      if (!bucket) continue;
      bucket.total += 1;
      if (row.level === 'error') bucket.errors += 1;
    }
    return { buckets, total: rows.length, errors: rows.filter((row) => row.level === 'error').length };
  },
  { roles: ['admin'] }
);
