import { prisma } from '@/server/db';
import { makeCollegeCode } from '@/server/colleges';
import { parseBody, route } from '@/server/guard';
import { collegeInput } from '@/server/schemas';
import { collegeInclude, toCollege } from '@/server/serializers';

export const GET = route(
  async () => {
    const rows = await prisma.college.findMany({ include: collegeInclude, orderBy: { name: 'asc' } });
    return rows.map(toCollege);
  },
  { roles: ['admin'] }
);

// A code left empty is made from the name; a taken one answers 409 ("Already exists").
export const POST = route(
  async (req) => {
    const input = await parseBody(req, collegeInput);
    const row = await prisma.college.create({ data: { ...input, code: input.code || (await makeCollegeCode(input.name)) }, include: collegeInclude });
    return toCollege(row);
  },
  { roles: ['admin'] }
);
