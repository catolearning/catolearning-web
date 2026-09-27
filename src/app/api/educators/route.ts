import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { educatorInput } from '@/server/schemas';
import { educatorInclude, toEducator } from '@/server/serializers';

// Educators are users with role instructor. Listing is open to the panels
// (course editor's educator picker, library filters).
export const GET = route(
  async () => {
    const rows = await prisma.user.findMany({ where: { role: 'instructor' }, include: educatorInclude, orderBy: { createdAt: 'asc' } });
    return rows.map(toEducator);
  },
  { roles: ['instructor', 'admin'] }
);

// Creating an educator whose email already has an account promotes it —
// that's how an admin turns a student into an instructor.
export const POST = route(
  async (req) => {
    const { imageUrl, ...input } = await parseBody(req, educatorInput);
    const row = await prisma.user.upsert({
      where: { email: input.email },
      create: { ...input, image: imageUrl, role: 'instructor' },
      update: { ...input, image: imageUrl || undefined, role: 'instructor' },
      include: educatorInclude,
    });
    return toEducator(row);
  },
  { roles: ['admin'] }
);
