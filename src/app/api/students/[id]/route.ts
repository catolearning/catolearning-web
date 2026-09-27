import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { studentInput } from '@/server/schemas';
import { studentInclude, toStudent } from '@/server/serializers';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { imageUrl, ...input } = await parseBody(req, studentInput.partial());
    const row = await prisma.user.update({ where: { id: params.id, role: 'student' }, data: { ...input, image: imageUrl }, include: studentInclude });
    return toStudent(row);
  },
  { roles: ['admin'] }
);

// Enrollments and progress go with the student; payments are kept.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    await prisma.user.delete({ where: { id: params.id, role: 'student' } });
  },
  { roles: ['admin'] }
);
