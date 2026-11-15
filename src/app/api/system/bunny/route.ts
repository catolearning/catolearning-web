import { z } from 'zod';
import { bunnyAccountStats, bunnyStreamStats } from '@/server/bunnyStats';
import { route, searchParams } from '@/server/guard';

// The admin Bunny page: video viewing (Bunny Stream) and the bunny.net account, over ?range= (7d, 30d or 90d).
export const GET = route(
  async (req) => {
    const range = z.enum(['7d', '30d', '90d']).catch('30d').parse(searchParams(req).get('range') ?? '30d');
    const [stream, account] = await Promise.all([bunnyStreamStats(range), bunnyAccountStats(range)]);
    return { stream, account };
  },
  { roles: ['admin'] }
);
