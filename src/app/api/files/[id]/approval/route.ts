import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { fileUsage } from '@/server/fileLibrary';
import { parseBody, route } from '@/server/guard';
import { approvalInput } from '@/server/schemas';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';

// An admin's verdict on an educator's PDF, like a video's.
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const input = await parseBody(req, approvalInput);
    // Lessons already showing it would be stuck: they can't be saved with a rejected PDF.
    if (input.action === 'reject' && ((await fileUsage()).get(params.id) ?? 0) > 0) throw new ApiError(409, 'A lesson shows this PDF. Take it off the lesson before rejecting it');
    const row = await prisma.libraryFile.update({
      where: { id: params.id },
      data: input.action === 'approve' ? { approval: 'approved', approvalNote: '' } : { approval: 'rejected', approvalNote: input.note },
      include: libraryFileInclude,
    });
    return toLibraryFile(row, await fileUsage());
  },
  { roles: ['admin'] }
);
