import { route } from '@/server/guard';
import { serverHealth } from '@/server/serverHealth';

// The server's live health for the admin Server page (refreshed every few seconds while open).
export const GET = route(() => serverHealth(), { roles: ['admin'] });
