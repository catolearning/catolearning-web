import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { ticketCommentInput } from '@/server/schemas';
import { person } from '@/server/serializers';

// A comment on a ticket. Staff who can only view Tickets may comment too (its rule in permissions.ts).
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const { body } = await parseBody(req, ticketCommentInput);
    const comment = await prisma.ticketComment.create({
      data: { ticketId: params.id, authorId: caller!.id, body },
      include: { author: { select: { id: true, name: true, image: true } } },
    });
    return { _id: comment.id, body: comment.body, author: person(comment.author), createdAt: comment.createdAt.toISOString() };
  },
  { roles: ['admin'] }
);
