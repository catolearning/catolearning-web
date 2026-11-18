import { binTicket } from '@/server/bin';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { ticketPatch } from '@/server/schemas';
import { assertAssignee, changesBetween, closedAtFor, moveTicket, recordTicketEvents, ticketDetailInclude, ticketInclude, toTicket, toTicketDetail } from '@/server/tickets';

type Params = { id: string };

// One ticket with its comments and history, for its drawer.
export const GET = route<Params>(async (_req, { params }) => toTicketDetail(await prisma.ticket.findUniqueOrThrow({ where: { id: params.id }, include: ticketDetailInclude })), {
  roles: ['admin'],
});

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const { status, ...input } = await parseBody(req, ticketPatch);
    await assertAssignee(input.assigneeId);
    const before = await prisma.ticket.findUniqueOrThrow({ where: { id: params.id } });
    // A new status from the form puts it at the bottom of that column.
    if (status && status !== before.status) {
      const { _count } = await prisma.ticket.aggregate({ where: { status }, _count: true });
      await moveTicket(params.id, status, _count);
    }
    const next = status ?? before.status;
    const after = await prisma.ticket.update({
      where: { id: params.id },
      data: { ...input, ...(next !== 'wont_do' && { closeReason: '' }), closedAt: closedAtFor(next, status && status !== before.status ? null : before.closedAt) },
      include: ticketInclude,
    });
    await recordTicketEvents(prisma, params.id, caller!.id, await changesBetween(before, after));
    return toTicket(after);
  },
  { roles: ['admin'] }
);

// To the Bin for 7 days, with its comments and history.
export const DELETE = route<Params>(async (_req, { params, caller }) => binTicket(params.id, caller), { roles: ['admin'] });
