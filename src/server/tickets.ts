import 'server-only';
import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import type { Ticket, TicketDetail } from '@/features/tickets/types';
import { ADMIN_PAGES } from '@/shared/permissions';
import { TICKET_COLUMNS, TICKET_PRIORITIES, TICKET_TYPES, WONT_DO, isClosedStatus, type TicketStatus } from '@/shared/tickets';
import { idList, prisma } from './db';
import { person } from './serializers';

// The Tickets board (/admin/tickets): admins' bug reports and feature requests. Columns are statuses;
// `position` orders the cards within one, top first, rewritten whole for the column a card lands in.

const personSelect = { select: { id: true, name: true, image: true } } as const;

export const ticketInclude = {
  reporter: personSelect,
  assignee: personSelect,
  _count: { select: { comments: true } },
} satisfies Prisma.TicketInclude;

/** One ticket with its conversation: comments and history, oldest first. */
export const ticketDetailInclude = {
  ...ticketInclude,
  comments: { include: { author: personSelect }, orderBy: { createdAt: 'asc' } },
  events: { include: { actor: personSelect }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.TicketInclude;

type TicketRow = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

export const toTicket = (t: TicketRow): Ticket => ({
  _id: t.id,
  number: t.number,
  type: t.type as Ticket['type'],
  title: t.title,
  description: t.description,
  priority: t.priority as Ticket['priority'],
  status: t.status as Ticket['status'],
  position: t.position,
  area: t.area,
  steps: t.steps,
  expected: t.expected,
  actual: t.actual,
  closeReason: t.closeReason,
  images: idList(t.images),
  commentCount: t._count.comments,
  reporter: person(t.reporter),
  assignee: person(t.assignee),
  createdAt: t.createdAt.toISOString(),
  updatedAt: t.updatedAt.toISOString(),
  closedAt: t.closedAt?.toISOString() ?? null,
});

/** The admins a ticket can be given to (and who raised them): every admin account. */
export async function ticketPeople() {
  const admins = await prisma.user.findMany({ where: { role: 'admin' }, select: { id: true, name: true, image: true }, orderBy: { name: 'asc' } });
  return admins.map((a) => person(a)!);
}

/** An assignee must be an admin. */
export async function assertAssignee(assigneeId: string | null | undefined) {
  if (!assigneeId) return;
  const user = await prisma.user.findUnique({ where: { id: assigneeId }, select: { role: true } });
  if (user?.role !== 'admin') throw new ApiError(400, 'Tickets can only be given to an admin');
}

/** A new ticket: the next number, at the bottom of its column. */
export async function createTicket(data: Omit<Prisma.TicketUncheckedCreateInput, 'number' | 'position'>) {
  return prisma.$transaction(async (tx) => {
    const [{ _max: numbers }, { _max: positions }] = await Promise.all([
      tx.ticket.aggregate({ _max: { number: true } }),
      tx.ticket.aggregate({ where: { status: data.status ?? 'backlog' }, _max: { position: true } }),
    ]);
    return tx.ticket.create({
      data: { ...data, number: (numbers.number ?? 0) + 1, position: (positions.position ?? -1) + 1, closedAt: isClosedStatus(data.status ?? '') ? new Date() : null },
      include: ticketInclude,
    });
  });
}

/** closedAt follows the status: set when it first closes, cleared when it's reopened. */
export const closedAtFor = (status: string, current: Date | null) => (isClosedStatus(status) ? (current ?? new Date()) : null);

/** Puts a ticket at `index` in a column (moving it there if it's elsewhere) and renumbers that column. */
export async function moveTicket(id: string, status: TicketStatus, index: number) {
  const ticket = await prisma.ticket.findUniqueOrThrow({ where: { id } });
  const column = await prisma.ticket.findMany({ where: { status, id: { not: id } }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], select: { id: true } });
  const ids = column.map((t) => t.id);
  ids.splice(Math.max(0, Math.min(index, ids.length)), 0, id);
  // One short batch, not a transaction held open across round trips, so it never waits on other writers.
  const [moved] = await prisma.$transaction([
    prisma.ticket.update({
      where: { id },
      data: { status, position: ids.indexOf(id), closedAt: closedAtFor(status, ticket.status === status ? ticket.closedAt : null), ...(status !== 'wont_do' && { closeReason: '' }) },
      include: ticketInclude,
    }),
    // Raw, so reordering doesn't count as editing the neighbours (updatedAt stays).
    ...ids.flatMap((ticketId, position) => (ticketId === id ? [] : [prisma.$executeRaw`UPDATE "Ticket" SET "position" = ${position} WHERE "id" = ${ticketId}`])),
  ]);
  return moved;
}

export const toTicketDetail = (t: Prisma.TicketGetPayload<{ include: typeof ticketDetailInclude }>): TicketDetail => ({
  ...toTicket(t),
  comments: t.comments.map((c) => ({ _id: c.id, body: c.body, author: person(c.author), createdAt: c.createdAt.toISOString() })),
  events: t.events.map((e) => ({ _id: e.id, kind: e.kind, detail: e.detail, actor: person(e.actor), createdAt: e.createdAt.toISOString() })),
});

// ---- History ------------------------------------------------------------------------------------

type Db = Pick<typeof prisma, 'ticketEvent'>;
type Event = { kind: string; detail: string };

const label = (list: readonly { value: string; label: string }[], value: string) => list.find((x) => x.value === value)?.label ?? value;
export const statusName = (status: string) => (status === WONT_DO.value ? WONT_DO.label : label(TICKET_COLUMNS, status));

export function recordTicketEvents(db: Db, ticketId: string, actorId: string | null, events: Event[]) {
  return events.length ? db.ticketEvent.createMany({ data: events.map((e) => ({ ...e, ticketId, actorId })) }) : null;
}

export const movedEvent = (from: string, to: string): Event => ({ kind: 'moved', detail: `${statusName(from)} → ${statusName(to)}` });

type Snapshot = {
  type: string;
  title: string;
  priority: string;
  status: string;
  area: string;
  assigneeId: string | null;
  description: string;
  steps: string;
  expected: string;
  actual: string;
  closeReason: string;
  images: Prisma.JsonValue;
};

const CONTENT: [keyof Snapshot, string][] = [
  ['description', 'description'],
  ['steps', 'steps'],
  ['expected', 'what should happen'],
  ['actual', 'what happens'],
  ['closeReason', 'reason'],
];

/** What a save changed, as history lines. */
export async function changesBetween(before: Snapshot, after: Snapshot): Promise<Event[]> {
  const events: Event[] = [];
  if (before.status !== after.status) events.push(movedEvent(before.status, after.status));
  if (before.assigneeId !== after.assigneeId) {
    const name = after.assigneeId ? (await prisma.user.findUnique({ where: { id: after.assigneeId }, select: { name: true } }))?.name : null;
    events.push({ kind: 'assigned', detail: after.assigneeId ? `to ${name || 'an admin'}` : 'nobody now' });
  }
  if (before.priority !== after.priority) events.push({ kind: 'priority', detail: `${label(TICKET_PRIORITIES, before.priority)} → ${label(TICKET_PRIORITIES, after.priority)}` });
  if (before.type !== after.type) events.push({ kind: 'type', detail: `${label(TICKET_TYPES, before.type)} → ${label(TICKET_TYPES, after.type)}` });
  if (before.title !== after.title) events.push({ kind: 'renamed', detail: after.title });
  const edited = CONTENT.filter(([key]) => before[key] !== after[key]).map(([, name]) => name);
  if (before.area !== after.area) edited.push(`page (${ADMIN_PAGES.find((p) => p.key === after.area)?.label ?? 'none'})`);
  if (JSON.stringify(idList(before.images)) !== JSON.stringify(idList(after.images))) edited.push('screenshots');
  if (edited.length) events.push({ kind: 'edited', detail: edited.join(', ') });
  return events;
}
