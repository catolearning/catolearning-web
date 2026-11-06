import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// For uptime monitors and the deploy script: 200 once the server answers and the database opens.
export const GET = route(
  async () => {
    await prisma.$queryRawUnsafe('SELECT 1');
    return { ok: true };
  },
  { public: true }
);
