import type { MessageKind, MessagesOverview, OutboundMessage } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { channelStatus } from '@/server/messaging';

// Which channels are set up, who can be messaged, and the latest messages sent.
export const GET = route(
  async (): Promise<MessagesOverview> => {
    const optedIn = { role: 'student' as const, marketingOptIn: true };
    const [optedInCount, optedInWithPhone, rows] = await Promise.all([
      prisma.user.count({ where: optedIn }),
      prisma.user.count({ where: { ...optedIn, phone: { not: null } } }),
      prisma.outboundMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { user: { select: { id: true, name: true } } } }),
    ]);
    const courseIds = [...new Set(rows.map((r) => r.courseId).filter((id): id is string => Boolean(id)))];
    const courses = new Map((await prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, courseTitle: true } })).map((c) => [c.id, c.courseTitle]));
    const messages: OutboundMessage[] = rows.map((r) => ({
      _id: r.id,
      channel: r.channel,
      kind: r.kind as MessageKind,
      status: r.status as OutboundMessage['status'],
      to: r.to,
      error: r.error,
      student: r.user ? { _id: r.user.id, name: r.user.name ?? '' } : null,
      courseTitle: r.courseId ? (courses.get(r.courseId) ?? null) : null,
      createdAt: r.createdAt.toISOString(),
    }));
    return { channels: channelStatus(), optedIn: optedInCount, optedInWithPhone, messages };
  },
  { roles: ['admin'] }
);
