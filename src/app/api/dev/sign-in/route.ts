import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

const DEMO_STUDENT = { email: 'richard.sanford@example.com', name: 'Richard Sanford' };
const SESSION_DAYS = 30;

// Dev-only shortcut to test the student side without a second Google
// account: writes an Auth.js database session for a seeded student and sets
// the same cookie Google sign-in would. 404s outside `npm run dev`.
export const POST = route(
  async () => {
    if (process.env.NODE_ENV !== 'development') throw new ApiError(404, 'Not found');
    const user = await prisma.user.upsert({
      where: { email: DEMO_STUDENT.email },
      create: { ...DEMO_STUDENT, role: 'student' },
      update: { role: 'student' },
    });
    const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    const session = await prisma.session.create({ data: { sessionToken: randomUUID(), userId: user.id, expires } });
    // Plain-http dev server, so Auth.js uses the unprefixed cookie name.
    (await cookies()).set('authjs.session-token', session.sessionToken, { httpOnly: true, sameSite: 'lax', path: '/', expires });
  },
  { public: true }
);
