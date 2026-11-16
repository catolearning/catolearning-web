import { z } from 'zod';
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
    const { imageUrl, collegeId, ...input } = await parseBody(req, studentInput.extend({ collegeId: z.string().min(1).nullable().optional() }));
    const college = collegeId ? { collegeId, collegeJoinedAt: new Date() } : {};
    const row = await prisma.user.create({ data: { ...input, image: imageUrl, role: 'student', ...college }, include: studentInclude });
    return toStudent(row);
  },
  { roles: ['admin'] }
);
