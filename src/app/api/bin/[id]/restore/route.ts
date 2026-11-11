import { restoreFromBin } from '@/server/bin';
import { route } from '@/server/guard';

type Params = { id: string };

// Puts the item back as it was; 409 with the reason when it can't be.
export const POST = route<Params>(async (_req, { params }) => restoreFromBin(params.id), { roles: ['admin'] });
