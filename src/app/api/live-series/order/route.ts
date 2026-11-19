import { parseBody, route } from '@/server/guard';
import { saveOrder } from '@/server/listOrder';
import { listOrderInput } from '@/server/schemas';

// Every live test series in the order an admin set (Change order); the site lists them the same way.
export const PUT = route(
  async (req) => {
    const { ids } = await parseBody(req, listOrderInput);
    await saveOrder('liveSeries', ids);
  },
  { roles: ['admin'] },
);
