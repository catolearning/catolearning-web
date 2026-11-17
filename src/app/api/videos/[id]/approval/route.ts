import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { guidsUsedByLessons } from '@/server/library';
import { parseBody, route } from '@/server/guard';
import { approvalInput } from '@/server/schemas';
import { toVideo } from '@/server/serializers';

// An admin's verdict on an educator's video: approved, it can be used in lessons; rejected, the educator
// sees why and can delete it.
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const input = await parseBody(req, approvalInput);
    // Lessons already showing it would be stuck: they can't be saved with a rejected video.
    if (input.action === 'reject') {
      const video = await prisma.video.findUniqueOrThrow({ where: { id: params.id }, select: { videoId: true } });
      if ((await guidsUsedByLessons()).has(video.videoId)) throw new ApiError(409, 'A lesson uses this video. Take it off the lesson before rejecting it');
    }
    const row = await prisma.video.update({
      where: { id: params.id },
      data: input.action === 'approve' ? { approval: 'approved', approvalNote: '' } : { approval: 'rejected', approvalNote: input.note },
    });
    return toVideo(row);
  },
  { roles: ['admin'] }
);
