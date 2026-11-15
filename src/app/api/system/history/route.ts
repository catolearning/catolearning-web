import { z } from 'zod';
import { serverHistory } from '@/server/digitalocean';
import { route, searchParams } from '@/server/guard';

// DigitalOcean's recorded graphs for the droplet over ?range= (1h, 6h, 24h or 7d).
export const GET = route(
  async (req) => serverHistory(z.enum(['1h', '6h', '24h', '7d']).catch('24h').parse(searchParams(req).get('range') ?? '24h')),
  { roles: ['admin'] }
);
