import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { testimonialPatch } from '@/server/schemas';
import { toTestimonial } from '@/server/serializers';
import { binTestimonial } from '@/server/bin';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, testimonialPatch);
    return toTestimonial(await prisma.testimonial.update({ where: { id: params.id }, data: input }));
  },
  { roles: ['admin'] }
);

export const DELETE = route<Params>(
  async (_req, { params, caller }) => binTestimonial(params.id, caller),
  { roles: ['admin'] }
);
