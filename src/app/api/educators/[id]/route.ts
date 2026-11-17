import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorPatch } from '@/server/schemas';
import { educatorInclude, toEducator } from '@/server/serializers';
import { binEducator } from '@/server/bin';
import { setEducatorAccount } from '@/server/educatorAccounts';

type Params = { id: string };

export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.educator.findUnique({ where: { id: params.id }, include: educatorInclude });
    if (!row) return null;
    // Public: the sign-in email is for admins only.
    return caller?.role === 'admin' ? toEducator(row) : { ...toEducator(row), account: null };
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { imageUrl, signInEmail, abilities, ...input } = await parseBody(req, educatorPatch);
    await prisma.$transaction(async (tx) => {
      const educator = await tx.educator.update({ where: { id: params.id }, data: { ...input, ...abilities, image: imageUrl } });
      if (signInEmail !== undefined) await setEducatorAccount(tx, educator, signInEmail);
    });
    return toEducator(await prisma.educator.findUniqueOrThrow({ where: { id: params.id }, include: educatorInclude }));
  },
  { roles: ['admin'] }
);

// Their courses must be reassigned first.
export const DELETE = route<Params>(
  async (_req, { params, caller }) => {
    const courses = await prisma.course.count({ where: { educatorId: params.id } });
    if (courses) throw new ApiError(409, `Reassign this educator's ${courses} course(s) before deleting them`);
    if (await prisma.user.count({ where: { educatorId: params.id } })) throw new ApiError(409, 'Remove this educator’s sign-in email before deleting them');
    return binEducator(params.id, caller);
  },
  { roles: ['admin'] }
);
