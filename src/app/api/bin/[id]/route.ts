import { purgeFromBin } from '@/server/bin';
import { route } from '@/server/guard';

type Params = { id: string };

// Delete forever: the entry goes now, with its files on Bunny.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    await purgeFromBin(params.id);
  },
  { roles: ['admin'] }
);
