import { route } from '@/server/guard';
import { reject } from '../../../_lib/changes';

export const POST = route<{ id: string }>(async (_req, { params, caller }) => reject(params.id, caller!.id), { roles: ['admin'] });
