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
  const previousStatus = useRef(status);
  const isSigningOut = useRef(false);

  // Signed in a moment ago, signed out now, and not by the sign-out button: the
  // session was ended elsewhere, almost always by a sign-in on another device.
  useEffect(() => {
    if (previousStatus.current === 'authenticated' && status === 'unauthenticated') {
      // The button's own sign-out lands here too; the flag stays set until then.
      if (isSigningOut.current) isSigningOut.current = false;
      else {
        queryClient.clear();
        toast.warn('You were signed out because your account was used on another device.');
      }
    }
    previousStatus.current = status;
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
