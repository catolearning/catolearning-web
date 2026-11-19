import { parseBody, route } from '@/server/guard';
import { saveOrder } from '@/server/listOrder';
import { listOrderInput } from '@/server/schemas';

// Every study material in the order an admin set (Change order); the site lists them the same way.
export const PUT = route(
  async (req) => {
    const { ids } = await parseBody(req, listOrderInput);
    await saveOrder('studyMaterial', ids);
  },
  { roles: ['admin'] }
);
