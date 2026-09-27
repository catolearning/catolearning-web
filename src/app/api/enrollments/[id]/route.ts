import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { enrollmentInput } from '@/server/schemas';
import { enrollmentInclude, toEnrollment } from '@/server/serializers';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, enrollmentInput.partial());
    return toEnrollment(await prisma.enrollment.update({ where: { id: params.id }, data: input, include: enrollmentInclude }));
  },
  { roles: ['admin'] }
);

export const DELETE = route<Params>(
  async (_req, { params }) => {
    await prisma.enrollment.delete({ where: { id: params.id } });
  },
  { roles: ['admin'] }
);
