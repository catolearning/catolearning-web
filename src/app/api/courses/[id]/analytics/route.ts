import { route } from '@/server/guard';
import { courseAnalytics } from '@/server/lessonAnalytics';

// Each lesson's Bunny views and retention next to how many students completed it (admins only).
export const GET = route<{ id: string }>((_req, { params }) => courseAnalytics(params.id), { roles: ['admin'] });
