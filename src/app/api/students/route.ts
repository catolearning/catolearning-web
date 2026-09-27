import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { studentInput } from '@/server/schemas';
import { studentInclude, toStudent } from '@/server/serializers';

export const GET = route(
  async () => {
    const rows = await prisma.user.findMany({ where: { role: 'student' }, include: studentInclude, orderBy: { createdAt: 'asc' } });
    return rows.map(toStudent);
  },
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const { imageUrl, ...input } = await parseBody(req, studentInput);
    const row = await prisma.user.create({ data: { ...input, image: imageUrl, role: 'student' }, include: studentInclude });
    return toStudent(row);
  },
  { roles: ['admin'] }
);
