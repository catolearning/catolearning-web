import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { checkLiveTest, listLiveTests } from '@/server/liveTests';
import { liveTestInput } from '@/server/schemas';

// Live mock tests: the public sees published ones; admins see all, with registration and attempt counts.
export const GET = route(async (_req, { caller }) => listLiveTests(caller), { public: true });

export const POST = route(
  async (req, { caller }) => {
    const input = await parseBody(req, liveTestInput);
    await checkLiveTest(input);
    const row = await prisma.liveTest.create({ data: input });
    return (await listLiveTests(caller, row.id))[0];
  },
  { roles: ['admin'] }
);
