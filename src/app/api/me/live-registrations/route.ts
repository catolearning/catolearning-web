import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// The live tests the caller asked to be reminded about.
export const GET = route(async (_req, { caller }) =>
  (await prisma.liveRegistration.findMany({ where: { userId: caller!.id }, select: { liveTestId: true } })).map((r) => r.liveTestId)
);
