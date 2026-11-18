import type { MessagesOverview } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { channelStatus } from '@/server/messaging';

// Which channels are set up, and who can be messaged. The messages sent are paged by ./sent.
export const GET = route(
  async (): Promise<MessagesOverview> => {
    const optedIn = { role: 'student' as const, marketingOptIn: true };
    const [optedInCount, optedInWithPhone] = await Promise.all([
      prisma.user.count({ where: optedIn }),
      prisma.user.count({ where: { ...optedIn, phone: { not: null } } }),
    ]);
    return { channels: channelStatus(), optedIn: optedInCount, optedInWithPhone };
  },
  { roles: ['admin'] }
);
