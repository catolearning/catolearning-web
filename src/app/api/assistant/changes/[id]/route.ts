import { route } from '@/server/guard';
import { ownChange } from '../../_lib/changes';
import { toChange } from '../../_lib/present';

// One proposal in full, for its approval page. Only the admin Claude made it for can open it.
export const GET = route<{ id: string }>(async (_req, { params, caller }) => toChange(await ownChange(params.id, caller!.id)), { roles: ['admin'] });
