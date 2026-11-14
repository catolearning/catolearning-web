import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { publishedLiveTests } from '@/server/liveTests';

type Params = { id: string };

// "Remind me" for a published live test that hasn't started (the reminder goes out before it starts).
export const POST = route<Params>(async (_req, { params, caller }) => {
  const live = (await publishedLiveTests()).find((l) => l.id === params.id);
  if (!live) throw new ApiError(404, 'Live test not found');
  if (live.startsAt.getTime() <= Date.now()) throw new ApiError(409, 'This live test has already started');
  await prisma.liveRegistration.upsert({ where: { liveTestId_userId: { liveTestId: live.id, userId: caller!.id } }, create: { liveTestId: live.id, userId: caller!.id }, update: {} });
});

export const DELETE = route<Params>(async (_req, { params, caller }) => {
  await prisma.liveRegistration.deleteMany({ where: { liveTestId: params.id, userId: caller!.id } });
});
