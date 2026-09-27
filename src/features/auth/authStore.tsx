'use client';

// Current session for the whole app, read from Auth.js (Google sign-in,
// httpOnly session cookie). The role comes from the account in the database.

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SessionProvider, useSession } from 'next-auth/react';
import * as authService from '@/features/auth/services/auth';
import type { Role, User } from '@/shared/types';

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
    <SessionProvider>
      <AuthStateProvider>{children}</AuthStateProvider>
    </SessionProvider>
  );
}

function AuthStateProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data: session, status } = useSession();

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
        await authService.signOut();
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
