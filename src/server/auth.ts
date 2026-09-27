import 'server-only';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import type { Role } from '@/shared/types';
import { prisma } from './db';
import { avatarOf } from './serializers';

declare module 'next-auth' {
  interface User {
    role?: Role;
  }
  interface Session {
    user: { id: string; name: string; email: string; image: string; role: Role };
  }
}

const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

// Google sign-in with database sessions (httpOnly cookie). New accounts are
// students; emails in ADMIN_EMAILS are promoted to admin on sign-in. Admins
// can pre-create an educator/student by email — Google verifies emails, so
// that person's first sign-in links to the existing row.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  providers: [Google({ allowDangerousEmailAccountLinking: true })],
  callbacks: {
    session({ session, user }) {
      return {
        expires: session.expires,
        user: { id: user.id, name: user.name ?? '', email: user.email, image: avatarOf(user.image), role: user.role ?? 'student' },
      };
    },
  },
  events: {
    async signIn({ user }) {
      if (user.email && adminEmails().includes(user.email.toLowerCase()) && user.role !== 'admin') {
        await prisma.user.update({ where: { email: user.email }, data: { role: 'admin' } });
      }
    },
  },
});
