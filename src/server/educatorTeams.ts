import 'server-only';
import type { Prisma } from '@/generated/prisma/client';

/** Makes exactly these educators the team's members: added ones move from any other team, dropped ones leave. */
export async function setTeamMembers(tx: Prisma.TransactionClient, teamId: string, educatorIds: string[]) {
  await tx.educator.updateMany({ where: { teamId, id: { notIn: educatorIds } }, data: { teamId: null } });
  if (educatorIds.length) await tx.educator.updateMany({ where: { id: { in: educatorIds } }, data: { teamId } });
}
