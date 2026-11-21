import { route } from '@/server/guard';
import { uptimeSummary } from '@/server/uptime';

// Uptime and incidents for the admin Server page's status section (src/server/uptime.ts).
export const GET = route(() => uptimeSummary(), { roles: ['admin'] });
