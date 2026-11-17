import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { collegeStudentsAdd } from '@/server/schemas';
import type { CollegeStudentsAdded } from '@/features/people/types';

type Params = { id: string };

// "anu.mathew92@…" → "Anu Mathew", for an account made from an email alone. Google sign-in later
// links to it by email (allowDangerousEmailAccountLinking), so the student keeps it.
const nameFromEmail = (email: string) =>
  email
    .split('@')[0]
    .replace(/[\d_]+/g, ' ')
    .split(/[.\-\s]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ') || email.split('@')[0];

// Puts students in this college: picked accounts and pasted emails. A student in another college is
// moved here; an email with no account becomes a student account in it; admins are left out.
export const POST = route<Params>(
  async (req, { params }) => {
    const { studentIds, people } = await parseBody(req, collegeStudentsAdd);
    const college = await prisma.college.findUniqueOrThrow({ where: { id: params.id }, select: { id: true, name: true } });

    const byEmail = new Map(people.map((p) => [p.email, p.name]));
    const found = await prisma.user.findMany({
      where: { OR: [{ id: { in: studentIds } }, { email: { in: [...byEmail.keys()] } }] },
      select: { id: true, email: true, role: true, collegeId: true },
    });

    const result: CollegeStudentsAdded = { name: college.name, added: 0, moved: 0, created: 0, alreadyIn: 0, skipped: [] };
    const toAdd: string[] = [];
    for (const user of found) {
      if (user.role !== 'student') result.skipped.push({ email: user.email, reason: user.role === 'educator' ? 'is an educator' : 'is an admin' });
      else if (user.collegeId === college.id) result.alreadyIn++;
      else {
        toAdd.push(user.id);
        if (user.collegeId) result.moved++;
        else result.added++;
      }
    }
    const now = new Date();
    const known = new Set(found.map((u) => u.email.toLowerCase()));
    const fresh = [...byEmail].filter(([email]) => !known.has(email));

    await prisma.$transaction([
      prisma.user.updateMany({ where: { id: { in: toAdd } }, data: { collegeId: college.id, collegeJoinedAt: now } }),
      ...fresh.map(([email, name]) =>
        prisma.user.create({ data: { email, name: name || nameFromEmail(email), role: 'student', collegeId: college.id, collegeJoinedAt: now } })
      ),
    ]);
    result.created = fresh.length;
    return result;
  },
  { roles: ['admin'] }
);
