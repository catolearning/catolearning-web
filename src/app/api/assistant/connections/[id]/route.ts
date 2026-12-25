import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// Disconnect: Claude's tokens stop working at once.
export const DELETE = route<{ id: string }>(
  async (_req, { params, caller }) => {
    const done = await prisma.assistantConnection.updateMany({ where: { id: params.id, userId: caller!.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!done.count) throw new ApiError(404, 'Already disconnected');
  },
  { roles: ['admin'] }
);
