import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { testimonialInput } from '@/server/schemas';
import { toTestimonial } from '@/server/serializers';

// Public: the landing page shows them. Only admins manage them.
export const GET = route(
  async () => {
    const rows = await cachedPublic('testimonials', () => prisma.testimonial.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }] }));
    return rows.map(toTestimonial);
  },
  { public: true }
);

export const POST = route(
  async (req) => {
    const { position, ...input } = await parseBody(req, testimonialInput);
    const last = await prisma.testimonial.aggregate({ _max: { position: true } });
    const row = await prisma.testimonial.create({ data: { ...input, position: position ?? (last._max.position ?? -1) + 1 } });
    return toTestimonial(row);
  },
  { roles: ['admin'] }
);
