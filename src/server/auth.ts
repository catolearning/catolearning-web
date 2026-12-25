import 'server-only';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { cleanPermissions, type Permissions } from '@/shared/permissions';
import type { Role } from '@/shared/types';
import { prisma } from './db';
import { readAttribution } from './attribution';
import { avatarOf } from './serializers';
import { forgetCallers } from './sessionCache';

declare module 'next-auth' {
  interface User {
    role?: Role;
    staffRoleId?: string | null;
    educatorId?: string | null;
  }
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      image: string;
      role: Role;
      createdAt: string;
      /** A staff role's pages; null for full admins and students (src/shared/permissions.ts). */
      permissions: Permissions | null;
      /** That role's name, shown in the panel ("Your role"); null for full admins and students. */
      staffRoleName: string | null;
      /** For educators: the Educator profile they sign in as. */
      educatorId: string | null;
    };
  }
}

// Admins set on the server. They're promoted again on every sign-in, so the admin panel can't remove them.
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

/**
 * A limited admin's pages, or null for a full admin (no staff role, or listed in ADMIN_EMAILS,
 * which can never be limited) and for students.
 */
export async function staffAccessOf(user: { role?: Role; staffRoleId?: string | null; email?: string | null }) {
  const full = { permissions: null, staffRoleName: null };
  if (user.role !== 'admin' || !user.staffRoleId) return full;
  if (user.email && adminEmails().includes(user.email.toLowerCase())) return full;
  const role = await prisma.staffRole.findUnique({ where: { id: user.staffRoleId }, select: { name: true, permissions: true } });
  return { permissions: cleanPermissions(role?.permissions) as Permissions, staffRoleName: role?.name ?? null };
}

// Google sign-in with database sessions (httpOnly cookie). New accounts are
// students; emails in ADMIN_EMAILS are promoted to admin on sign-in. Admins
// can pre-create a student by email — Google verifies emails, so
// that person's first sign-in links to the existing row.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  providers: [Google({ allowDangerousEmailAccountLinking: true })],
  callbacks: {
    async session({ session, user }) {
      return {
        expires: session.expires,
        user: {
          id: user.id,
          name: user.name ?? '',
          email: user.email,
          image: avatarOf(user.image),
          role: user.role ?? 'student',
          ...(await staffAccessOf(user)),
          educatorId: user.role === 'educator' ? (user.educatorId ?? null) : null,
          // For the sign-up conversion: the browser reports a new account once.
          createdAt: ((user as { createdAt?: Date }).createdAt ?? new Date(0)).toISOString(),
        },
      };
    },
  },
  events: {
    // Where a new account came from, for the marketing report. Never blocks sign-up.
    async createUser({ user }) {
      const source = await readAttribution();
      if (source && user.id) await prisma.user.update({ where: { id: user.id }, data: { signupSource: source } }).catch(() => undefined);
    },
    async signIn({ user, profile }) {
      if (!user.email) return;
      const isConfigAdmin = adminEmails().includes(user.email.toLowerCase());
      if (isConfigAdmin && (user.role !== 'admin' || user.staffRoleId)) {
        // A server admin is never also an educator account.
        await prisma.user.update({ where: { email: user.email }, data: { role: 'admin', staffRoleId: null, educatorId: null } });
      }
      // One device per student account, so accounts can't be shared: signing in ends every other session.
      // The session for this sign-in already exists (Auth.js creates it before this event) and is the newest.
      // Admins and educators are exempt; they use their panels from several devices.
      if (user.id && !isConfigAdmin && user.role !== 'admin' && user.role !== 'educator') {
        const sessions = await prisma.session.findMany({ where: { userId: user.id }, orderBy: { expires: 'desc' }, select: { sessionToken: true } });
        if (sessions.length > 1) {
          await prisma.session.deleteMany({ where: { sessionToken: { in: sessions.slice(1).map((session) => session.sessionToken) } } });
          // The other device must not keep working off the in-memory session cache.
          forgetCallers(user.id);
        }
      }
      // The Google account is the source of truth for name and photo: this fills in accounts an admin
      // created ahead of time (by email, with a typed name and the generic avatar) and keeps photos current.
      const name = typeof profile?.name === 'string' && profile.name.trim() ? profile.name.trim() : null;
      const image = typeof profile?.picture === 'string' && profile.picture ? profile.picture : null;
      if ((name && name !== user.name) || (image && image !== user.image)) {
        await prisma.user.update({ where: { email: user.email }, data: { ...(name && { name }), ...(image && { image }) } });
      }
    },
    // A signed-out session must stop working at once, not when the in-memory session cache expires.
    signOut(message) {
      if ('session' in message && message.session) forgetCallers(message.session.userId);
    },
  },
});
