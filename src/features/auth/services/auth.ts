import { signIn, signOut as authSignOut } from 'next-auth/react';
import { http } from '@/api/http';

// Google OAuth via Auth.js. Sign-in is a full-page redirect to Google and
// back to the current page; the session lives in an httpOnly cookie and the
// role comes from the account (see src/server/auth.ts).

export async function signInWithGoogle(): Promise<void> {
  await signIn('google', { redirectTo: window.location.href });
}

// Dev only (see src/app/api/dev/sign-in). Reloads so the session is re-read.
export async function signInAsDemoStudent(): Promise<void> {
  await http.post('/dev/sign-in');
  window.location.reload();
}

export async function signOut(): Promise<void> {
  await authSignOut({ redirect: false });
}
