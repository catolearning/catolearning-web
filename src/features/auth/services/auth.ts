import { signIn, signOut as authSignOut } from 'next-auth/react';

// Google OAuth via Auth.js. Sign-in is a full-page redirect to Google and
// back to the current page; the session lives in an httpOnly cookie and the
// role comes from the account (see src/server/auth.ts).

export async function signInWithGoogle(): Promise<void> {
  await signIn('google', { redirectTo: window.location.href });
}

export async function signOut(): Promise<void> {
  await authSignOut({ redirect: false });
}
