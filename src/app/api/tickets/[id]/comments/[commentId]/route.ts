import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// Taking back a comment: its author only (a full admin may remove anyone's).
export const DELETE = route<{ id: string; commentId: string }>(
  async (_req, { params, caller }) => {
    const comment = await prisma.ticketComment.findFirstOrThrow({ where: { id: params.commentId, ticketId: params.id } });
    if (comment.authorId !== caller!.id && caller!.permissions !== null) throw new ApiError(403, 'You can only delete your own comments');
    await prisma.ticketComment.delete({ where: { id: comment.id } });
  },
  { roles: ['admin'] }
);
