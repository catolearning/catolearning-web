import { z } from 'zod';
import { embedUrl } from '@/server/bunny';
import { parseBody, route } from '@/server/guard';
import { ownedVideoByGuid } from '@/server/library';

// Preview of a signed URL for the video settings panel. Students get theirs
// in the course response (serializers.ts), not from here.
export const POST = route<{ guid: string }>(
  async (req, { params, caller }) => {
    await ownedVideoByGuid(params.guid, caller);
    const { expiresInMinutes } = await parseBody(req, z.object({ expiresInMinutes: z.number().int().positive() }));
    return { url: embedUrl(params.guid, { enabled: true, expiresInMinutes }) };
  },
  { roles: ['instructor', 'admin'] }
);
