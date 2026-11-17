import { prisma } from '@/server/db';
import { checkIn } from '@/server/courseEditing';
import { assertOwnCourse } from '@/server/educatorScope';
import { route } from '@/server/guard';

// The course editor checks in while open (every 20s) and hears who else is editing the course. A GET,
// like the panel's presence: a write would clear the server's caches every time (route()) and be logged as
// activity. A closed editor simply stops checking in and drops out after 45s.
export const GET = route<{ id: string }>(
  async (_req, { params, caller }) => {
    const educatorId = caller!.educatorId!;
    await assertOwnCourse(educatorId, params.id);
    const me = await prisma.educator.findUniqueOrThrow({ where: { id: educatorId }, select: { id: true, name: true } });
    return { others: checkIn(params.id, me) };
  },
  { roles: ['educator'] }
);
