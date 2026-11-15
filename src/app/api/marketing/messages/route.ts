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
      // Without the email bodies: one is fetched when the admin opens it.
      prisma.outboundMessage.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
        omit: { html: true },
        include: { user: { select: { id: true, name: true } } },
      }),
    ]);
    const idsOf = (key: 'courseId' | 'bundleId') => [...new Set(rows.map((r) => r[key]).filter((id): id is string => Boolean(id)))];
    const [courseRows, bundleRows] = await Promise.all([
      prisma.course.findMany({ where: { id: { in: idsOf('courseId') } }, select: { id: true, courseTitle: true } }),
      prisma.bundle.findMany({ where: { id: { in: idsOf('bundleId') } }, select: { id: true, title: true } }),
    ]);
    const titles = new Map([...courseRows.map((c) => [c.id, c.courseTitle] as const), ...bundleRows.map((b) => [b.id, b.title] as const)]);
    const messages: OutboundMessage[] = rows.map((r) => ({
      _id: r.id,
      channel: r.channel,
      kind: r.kind as MessageKind,
      status: r.status as OutboundMessage['status'],
      to: r.to,
      error: r.error,
      subject: r.subject,
      student: r.user ? { _id: r.user.id, name: r.user.name ?? '' } : null,
      courseTitle: titles.get(r.courseId ?? r.bundleId ?? '') ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
    return { channels: channelStatus(), optedIn: optedInCount, optedInWithPhone, messages };
  },
  { roles: ['admin'] }
);
