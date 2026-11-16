import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import type { CollegeInvite } from '@/features/people/types';

type Params = { code: string };

// What a college's join link shows before signing in: its name, and whether it still takes students.
export const GET = route<Params>(
  async (_req, { params }): Promise<CollegeInvite> => {
    const college = await prisma.college.findUnique({ where: { code: params.code.toUpperCase() }, select: { name: true, place: true, isOpen: true } });
    if (!college) throw new ApiError(404, 'This college link isn’t valid');
    return college;
  },
  { public: true }
);
