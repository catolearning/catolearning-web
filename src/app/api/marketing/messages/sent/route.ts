import type { MessageKind, OutboundMessage } from '@/features/marketing/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { pageRequest, since } from '@/server/paging';

// Every email and WhatsApp the site sent, a page at a time, newest first: searched (student, address,
// subject, error, course) and filtered (kind, channel, status, course, when) by the server.
export const GET = route(
  async (req) => {
    const paging = pageRequest(req) ?? { page: 1, size: 50, skip: 0, words: [], get: () => '' };
    const { words, get } = paging;
    const course = get('course');
    // Course titles are matched to their ids first: messages keep the id.
    const titleMatches = await Promise.all(
      words.map(async (w) => [
        ...(await prisma.course.findMany({ where: { courseTitle: { contains: w } }, select: { id: true } })).map((c) => c.id),
        ...(await prisma.bundle.findMany({ where: { title: { contains: w } }, select: { id: true } })).map((b) => b.id),
      ])
    );
    const after = since(get('date'));
    const where: Prisma.OutboundMessageWhereInput = {
      AND: [
        ...words.map((w, i) => ({
          OR: [
            { user: { name: { contains: w } } },
            { to: { contains: w } },
            { subject: { contains: w } },
            { error: { contains: w } },
            { courseId: { in: titleMatches[i] } },
            { bundleId: { in: titleMatches[i] } },
          ],
        })),
        get('kind') ? { kind: get('kind') } : {},
        get('channel') ? { channel: get('channel') as Prisma.EnumMessageChannelFilter['equals'] } : {},
        get('status') ? { status: get('status') } : {},
        course ? { OR: [{ courseId: course }, { bundleId: course }] } : {},
        after ? { createdAt: { gte: after } } : {},
      ],
    };
    const [rows, total, all] = await Promise.all([
      // Without the email bodies: one is fetched when the admin opens it.
      prisma.outboundMessage.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: paging.skip,
        take: paging.size,
        omit: { html: true },
        include: { user: { select: { id: true, name: true } } },
      }),
      prisma.outboundMessage.count({ where }),
      prisma.outboundMessage.count(),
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
    return { rows: messages, total, all };
  },
  { roles: ['admin'] }
);
