import type { Testimonial } from '@/features/home/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

export const GET = route(
  async (): Promise<Testimonial[]> => {
    const rows = await prisma.testimonial.findMany({ orderBy: { position: 'asc' } });
    return rows.map(({ name, role, image, rating, feedback }) => ({ name, role, image, rating, feedback }));
  },
  { public: true }
);
