import { z } from 'zod';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { studentInput } from '@/server/schemas';
import { pageRequest, since, type PageRequest } from '@/server/paging';
import { studentInclude, toStudent } from '@/server/serializers';
import type { Prisma } from '@/generated/prisma/client';

// Every student (pickers), or (with ?page=) one page, newest first, searched and filtered by the server.
export const GET = route(
  async (req) => {
    const paging = pageRequest(req);
    if (!paging) return (await prisma.user.findMany({ where: { role: 'student' }, include: studentInclude, orderBy: { createdAt: 'asc' } })).map(toStudent);
    const where = await studentsWhere(paging);
    const [rows, total, all] = await Promise.all([
      prisma.user.findMany({ where, include: studentInclude, orderBy: { createdAt: 'desc' }, skip: paging.skip, take: paging.size }),
      prisma.user.count({ where }),
      prisma.user.count({ where: { role: 'student' } }),
    ]);
    return { rows: rows.map(toStudent), total, all };
  },
  { roles: ['admin'] }
);

// The Students page's search (each word in the name, email, college or any phone number) and filters.
async function studentsWhere({ words, get }: PageRequest): Promise<Prisma.UserWhereInput> {
  const college = get('college');
  const enrolled = get('enrolled');
  // Other numbers are a JSON list, which Prisma can't search in SQLite: their matches are found directly.
  const byOtherPhone = await Promise.all(
    words.map(async (w) => (await prisma.$queryRaw<{ id: string }[]>`SELECT "id" FROM "User" WHERE "role" = 'student' AND "otherPhones" LIKE ${`%${w}%`}`).map((r) => r.id))
  );
  return {
    role: 'student',
    AND: [
      ...words.map((w, i) => ({
        OR: [{ name: { contains: w } }, { email: { contains: w } }, { phone: { contains: w } }, { college: { name: { contains: w } } }, { id: { in: byOtherPhone[i] } }],
      })),
      // One student by id (a form's lookup showing who's picked).
      get('id') ? { id: get('id') } : {},
      college === 'none' ? { collegeId: null } : college ? { collegeId: college } : {},
      enrolled === 'yes' ? { enrollments: { some: {} } } : enrolled === 'no' ? { enrollments: { none: {} } } : {},
      since(get('date')) ? { createdAt: { gte: since(get('date')) } } : {},
    ],
  };
}

export const POST = route(
  async (req) => {
    const { imageUrl, collegeId, ...input } = await parseBody(req, studentInput.extend({ collegeId: z.string().min(1).nullable().optional() }));
    const college = collegeId ? { collegeId, collegeJoinedAt: new Date() } : {};
    const row = await prisma.user.create({ data: { ...input, image: imageUrl, role: 'student', ...college }, include: studentInclude });
    return toStudent(row);
  },
  { roles: ['admin'] }
);
