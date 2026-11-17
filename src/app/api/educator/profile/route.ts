import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorProfileInput } from '@/server/schemas';
import { avatarOf } from '@/server/serializers';
import { educatorIdFor } from '@/server/educatorScope';

// An educator's own name, photo and bio, shown on their course pages and the About page.
export const PATCH = route(
  async (req, { caller }) => {
    const { imageUrl, ...input } = await parseBody(req, educatorProfileInput);
    const row = await prisma.educator.update({ where: { id: educatorIdFor(caller, req) }, data: { ...input, image: imageUrl || null } });
    return { _id: row.id, name: row.name, imageUrl: avatarOf(row.image), bio: row.bio ?? '' };
  },
  { roles: ['educator'] }
);
