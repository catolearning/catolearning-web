'use client';

// Current session for the whole app, read from Auth.js (Google sign-in,
// httpOnly session cookie). The role comes from the account in the database.

import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SessionProvider, useSession } from 'next-auth/react';
import * as authService from '@/features/auth/services/auth';
import type { Role, User } from '@/shared/types';
import { useToast } from '@/shared/ui/Toast';

interface AuthContextValue {
  /** False until the session has been fetched. */
  isReady: boolean;
  user: User | null;
  role: Role | null;
  isSignedIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SIGNED_IN_KEY = 'auth:signed-in';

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

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    // Rechecked every minute and on tab focus, so a device signed out by a sign-in elsewhere
    // (students get one device at a time) notices quickly, even mid-video.
    <SessionProvider refetchInterval={60} refetchOnWindowFocus>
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

  const value = useMemo<AuthContextValue>(() => {
    const user: User | null = session?.user
      ? { _id: session.user.id, name: session.user.name, email: session.user.email, imageUrl: session.user.image }
      : null;
    return {
      isReady: status !== 'loading',
      user,
      role: session?.user?.role ?? null,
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
