import { route } from '@/server/guard';
import { approve, ownChange } from '../../../_lib/changes';
import { toChange } from '../../../_lib/present';

// The only way anything Claude proposed happens: the admin it was made for, signed in here, says yes.
export const POST = route<{ id: string }>(
  async (_req, { params, caller }) => {
    await approve(params.id, caller!.id);
    return toChange(await ownChange(params.id, caller!.id));
  },
  { roles: ['admin'] }
);
