import type { AssistantOverview } from '@/features/assistant/types';
import { clientName, MCP_URL } from '@/server/assistant/oauth';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { toChangeSummary } from './_lib/present';

// The signed-in admin's own proposals from Claude, newest first, and the Claude apps connected as them.
export const GET = route(
  async (_req, { caller }): Promise<AssistantOverview> => {
    const [changes, connections] = await Promise.all([
      prisma.assistantChange.findMany({ where: { userId: caller!.id }, orderBy: { createdAt: 'desc' }, take: 200 }),
      prisma.assistantConnection.findMany({ where: { userId: caller!.id, revokedAt: null, refreshExpiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } }),
    ]);
    return {
      changes: changes.map(toChangeSummary),
      connections: connections.map((c) => ({ _id: c.id, client: clientName(c.clientId), createdAt: c.createdAt.toISOString(), lastUsedAt: c.lastUsedAt?.toISOString() ?? null })),
      connectorUrl: MCP_URL,
    };
  },
  { roles: ['admin'] }
);
