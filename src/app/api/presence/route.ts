import { ApiError } from '@/api/errors';
import { route, searchParams } from '@/server/guard';
import { heartbeat, leave } from '@/server/presence';

// The admin panel's heartbeat: this tab is on `path` (and typing, with `editing=1`); the answer is
// everyone in the panel now. A GET so view-only staff send it too; `leave=1` drops the tab at once.
export const GET = route(
  async (req, { caller }) => {
    const params = searchParams(req);
    const tabId = params.get('tab') ?? '';
    if (!/^[\w-]{6,64}$/.test(tabId)) throw new ApiError(400, 'Missing tab id');
    if (params.get('leave') === '1') {
      leave(tabId);
      return [];
    }
    const path = params.get('path') ?? '';
    if (!path.startsWith('/admin')) throw new ApiError(400, 'Not a panel page');
    return heartbeat({ userId: caller!.id, tabId, path, editing: params.get('editing') === '1' });
  },
  { roles: ['admin'] }
);
