import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { ticketInput } from '@/server/schemas';
import { assertAssignee, createTicket, recordTicketEvents, statusName, ticketInclude, ticketPeople, toTicket } from '@/server/tickets';

// The Tickets board: every ticket (the board hides closed ones itself) and the admins they can go to.
export const GET = route(
  async () => {
    const [tickets, people] = await Promise.all([
      prisma.ticket.findMany({ include: ticketInclude, orderBy: [{ status: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }] }),
      ticketPeople(),
    ]);
    return { tickets: tickets.map(toTicket), people };
  },
  { roles: ['admin'] }
);

// Raising one: the caller is its reporter.
export const POST = route(
  async (req, { caller }) => {
    const input = await parseBody(req, ticketInput);
    await assertAssignee(input.assigneeId);
    const ticket = await createTicket({ ...input, reporterId: caller!.id });
    await recordTicketEvents(prisma, ticket.id, caller!.id, [{ kind: 'created', detail: statusName(ticket.status) }]);
    return toTicket(ticket);
  },
  { roles: ['admin'] }
);
