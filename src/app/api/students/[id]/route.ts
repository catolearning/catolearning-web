import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { studentPatch } from '@/server/schemas';
import { studentInclude, toStudent } from '@/server/serializers';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { imageUrl, collegeId, ...input } = await parseBody(req, studentPatch);
    // Moving a student to another college (or out of one) starts their date in it afresh.
    const current = collegeId === undefined ? undefined : await prisma.user.findUnique({ where: { id: params.id }, select: { collegeId: true } });
    const college = collegeId === undefined || current?.collegeId === collegeId ? {} : { collegeId, collegeJoinedAt: collegeId ? new Date() : null };
    const row = await prisma.user.update({ where: { id: params.id, role: 'student' }, data: { ...input, image: imageUrl, ...college }, include: studentInclude });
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
