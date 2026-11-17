import { z } from 'zod';
import { updateBunnyVideo } from '@/server/bunny';
import { prisma } from '@/server/db';
import { editableVideo } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { parseBody, route } from '@/server/guard';
import { assertVideosUnused, refreshLessonsUsing } from '@/server/library';
import { toVideo } from '@/server/serializers';
import { binVideo } from '@/server/bin';

type Params = { id: string };

// Renames one of the educator's own uploads (on Bunny first; lessons using it follow).
export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const video = await editableVideo(educatorIdFor(caller, req), params.id);
    const { fileName } = await parseBody(req, z.object({ fileName: z.string().trim().min(1).max(200) }));
    if (fileName !== video.fileName) await updateBunnyVideo(video.videoId, { title: fileName });
    const row = await prisma.video.update({ where: { id: video.id }, data: { fileName } });
    await refreshLessonsUsing(row);
    return toVideo(row);
  },
  { roles: ['educator'] }
);

// Refused while a lesson uses it. To the Bin, where admins can restore it for 7 days.
export const DELETE = route<Params>(
  async (req, { params, caller }) => {
    const video = await editableVideo(educatorIdFor(caller, req), params.id);
    await assertVideosUnused([video.id]);
    return binVideo(video.id, caller);
  },
  { roles: ['educator'] }
);
