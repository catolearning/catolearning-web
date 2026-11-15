import { ApiError } from '@/api/errors';
import type { RenderedEmail } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// One sent email as the student got it (saved since emails were logged with their content).
export const GET = route<{ id: string }>(
  async (_req, { params }): Promise<RenderedEmail> => {
    const row = await prisma.outboundMessage.findUnique({ where: { id: params.id }, select: { subject: true, html: true } });
    if (!row?.html) throw new ApiError(404, 'This email’s content wasn’t saved (it was sent before emails were kept)');
    return { subject: row.subject ?? '', html: row.html };
  },
  { roles: ['admin'] }
);
