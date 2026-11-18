import { parseBody, route } from '@/server/guard';
import { ticketMove } from '@/server/schemas';
import { prisma } from '@/server/db';
import { moveTicket, movedEvent, recordTicketEvents, toTicket } from '@/server/tickets';

// Dragged on the board: into a column (its status) at a place in it.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const { status, index } = await parseBody(req, ticketMove);
    const { status: from } = await prisma.ticket.findUniqueOrThrow({ where: { id: params.id }, select: { status: true } });
    const ticket = await moveTicket(params.id, status, index);
    // Reordering within a column isn't history; changing column is.
    if (from !== status) await recordTicketEvents(prisma, params.id, caller!.id, [movedEvent(from, status)]);
    return toTicket(ticket);
  },
  { roles: ['admin'] }
);
