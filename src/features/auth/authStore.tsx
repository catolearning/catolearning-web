'use client';

// Current session for the whole app, read from Auth.js (Google sign-in,
// httpOnly session cookie). The role comes from the account in the database.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SessionProvider, useSession } from 'next-auth/react';
import * as authService from '@/features/auth/services/auth';
import type { Permissions } from '@/shared/permissions';
import type { Role, User } from '@/shared/types';
import { useToast } from '@/shared/ui/Toast';
import { track } from '@/shared/lib/analytics';

interface AuthContextValue {
  /** False until the session has been fetched. */
  isReady: boolean;
  user: User | null;
  role: Role | null;
  /** A limited admin's pages; null for full admins (and students). */
  permissions: Permissions | null;
  /** A limited admin's role name; null for full admins (and students). */
  staffRoleName: string | null;
  isSignedIn: boolean;
  signInWithGoogle: (next?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SIGNED_IN_KEY = 'auth:signed-in';
const SIGNUP_KEY = 'auth:signup-tracked';
/** An account this new, seen for the first time in this browser, counts as a sign-up. */
const NEW_ACCOUNT_MS = 30 * 60 * 1000;

// Best effort: storage can be unavailable (private mode), and then the notice is just skipped.
const readSignedIn = () => {
  try {
    return localStorage.getItem(SIGNED_IN_KEY) === '1';
  } catch {
    return false;
  }
};
const writeSignedIn = (on: boolean) => {
  try {
    if (on) localStorage.setItem(SIGNED_IN_KEY, '1');
    else localStorage.removeItem(SIGNED_IN_KEY);
  } catch {
    // Ignored, see readSignedIn.
  }
};

/** How often a visible tab rechecks the session, in seconds. */
const SESSION_RECHECK = 180;

/** Whether the page is on screen; hidden tabs (and phones in pockets) stop polling. */
function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const visible = usePageVisible();
  return (
    // Rechecked every 3 minutes while the tab is on screen, and at once whenever it comes back
    // into view, so a device signed out by a sign-in elsewhere (students get one device at a
    // time) notices soon, even mid-video. Hidden tabs don't poll: /api/auth/session was the
    // server's most frequent request.
    <SessionProvider refetchInterval={visible ? SESSION_RECHECK : 0} refetchOnWindowFocus>
      <AuthStateProvider>{children}</AuthStateProvider>
    </SessionProvider>
  );
}

function AuthStateProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: session, status } = useSession();
  const isSigningOut = useRef(false);

  // The browser remembers that it was signed in. Finding itself signed out later, without the
  // Sign out button, means the session was ended elsewhere: almost always a sign-in on another
  // device (students get one at a time). Checked on every load too, since people refresh to see.
  useEffect(() => {
    if (status === 'authenticated') writeSignedIn(true);
    if (status !== 'unauthenticated') return;
    if (readSignedIn() && !isSigningOut.current) {
      queryClient.clear();
      toast.warn('You were signed out because your account was signed in on another device.');
    }
    isSigningOut.current = false;
    writeSignedIn(false);
  }, [status, queryClient, toast]);

  // The sign-up conversion for ads (does nothing without cookie consent).
  const createdAt = session?.user?.createdAt;
  const userId = session?.user?.id;
  useEffect(() => {
    if (!createdAt || !userId || Date.now() - new Date(createdAt).getTime() > NEW_ACCOUNT_MS) return;
    try {
      if (localStorage.getItem(SIGNUP_KEY) === userId) return;
      localStorage.setItem(SIGNUP_KEY, userId);
    } catch {
      return;
    }
    track({ name: 'sign_up' });
  }, [createdAt, userId]);

  const value = useMemo<AuthContextValue>(() => {
    const user: User | null = session?.user
      ? { _id: session.user.id, name: session.user.name, email: session.user.email, imageUrl: session.user.image }
      : null;
    return {
      isReady: status !== 'loading',
      user,
      role: session?.user?.role ?? null,
      permissions: session?.user?.permissions ?? null,
      staffRoleName: session?.user?.staffRoleName ?? null,
      isSignedIn: Boolean(user),
      signInWithGoogle: authService.signInWithGoogle,
      signOut: async () => {
        isSigningOut.current = true;
        writeSignedIn(false);
        try {
          await authService.signOut();
        } catch (error) {
          isSigningOut.current = false;
          throw error;
        }
        // Nothing cached for the previous account should outlive it.
        queryClient.clear();
      },
    };
  }, [session, status, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
