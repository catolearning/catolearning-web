import { cookies } from 'next/headers';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route, VIEW_AS_COOKIE, type Caller } from '@/server/guard';
import { viewAsInput } from '@/server/schemas';

// "View as student" for admins: the site answers every request as a student would get it (see
// getCaller in guard.ts), read-only, until the admin exits. Any admin may view as any signed-in
// student; full admins may also view as a particular student, to see what they see (support).
// Starting and ending are recorded on the Activity page like any admin change.

const FOUR_HOURS = 4 * 60 * 60;

// `view` is the cookie's value: read from the request, or the one just set (a cookie set in this
// request isn't read back until the next).
async function state(caller: Caller, view: string | undefined) {
  if (!view) return { active: false as const, student: null, name: null };
  const studentId = view.startsWith('student:') ? view.slice('student:'.length) : null;
  if (!studentId) return { active: true as const, student: null, name: 'any student' };
  // A limited admin's cookie for a particular student is ignored (getCaller), so it isn't active for them.
  if (caller.permissions) return { active: false as const, student: null, name: null };
  const row = await prisma.user.findUnique({ where: { id: studentId }, select: { id: true, name: true, email: true, image: true } });
  return {
    active: true as const,
    student: row ? { _id: row.id, name: row.name, email: row.email, imageUrl: row.image ?? '' } : null,
    name: row?.name ?? 'a deleted student',
  };
}

export const GET = route(async (_req, { caller }) => state(caller!, (await cookies()).get(VIEW_AS_COOKIE)?.value), { roles: ['admin'], asSelf: true });

export const POST = route(
  async (req, { caller }) => {
    const { studentId } = await parseBody(req, viewAsInput);
    if (studentId) {
      if (caller!.permissions) throw new ApiError(403, 'Only full admins can view the site as a particular student');
      const student = await prisma.user.findUnique({ where: { id: studentId }, select: { role: true } });
      if (!student || student.role !== 'student') throw new ApiError(404, 'No such student');
    }
    const view = studentId ? `student:${studentId}` : 'student';
    (await cookies()).set(VIEW_AS_COOKIE, view, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: FOUR_HOURS,
    });
    return state(caller!, view);
  },
  { roles: ['admin'], asSelf: true }
);

// Back to the admin's own view.
export const DELETE = route(
  async () => {
    (await cookies()).delete(VIEW_AS_COOKIE);
  },
  { roles: ['admin'], asSelf: true }
);
