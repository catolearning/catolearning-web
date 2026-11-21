import { signIn, signOut as authSignOut } from 'next-auth/react';
import { http } from '@/api/http';
import type { User } from '@/shared/types';

// Google OAuth via Auth.js. Sign-in is a full-page redirect to Google and
// back to the current page; the session lives in an httpOnly cookie and the
// role comes from the account (see src/server/auth.ts).

// `next` is a path on this site to land on afterwards (e.g. the checkout the
// visitor was heading to), so they don't have to press the button again.
export async function signInWithGoogle(next?: string): Promise<void> {
  const safe = next && next.startsWith('/') && !next.startsWith('//') ? new URL(next, window.location.origin).href : window.location.href;
  await signIn('google', { redirectTo: safe });
}

// Dev only (see src/app/api/dev/sign-in). Reloads so the session is re-read.
export async function signInAsDemoStudent(): Promise<void> {
  await http.post('/dev/sign-in');
  window.location.reload();
}

export async function signOut(): Promise<void> {
  await authSignOut({ redirect: false });
}

/** An admin's "View as student": off, any student (student null), or a particular student. */
export interface ViewAsState {
  active: boolean;
  student: User | null;
  name: string | null;
}

export const getViewAs = () => http.get<ViewAsState>('/view-as');

/** Start viewing the site as any student (null) or a particular one (full admins). */
export const startViewAs = (studentId: string | null) => http.post<ViewAsState>('/view-as', { studentId });

export const stopViewAs = () => http.delete('/view-as');
