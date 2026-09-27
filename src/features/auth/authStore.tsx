'use client';

// Current session for the whole app. Mock auth only — there's no real
// backend or Google OAuth yet, so the sign-in modal lets the visitor pick
// which role to preview as (see services/auth).
//
// Read via useSyncExternalStore (rather than useState+useEffect) so the
// hydration mismatch between the server ("signed out") and whatever's
// actually stored in the browser is resolved by React itself, before paint.

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as authService from '@/features/auth/services/auth';
import type { Role, User } from '@/types/entities';

interface AuthContextValue {
  /** False during server render and hydration, before the session is read. */
  isReady: boolean;
  user: User | null;
  role: Role | null;
  isSignedIn: boolean;
  signInWithGoogle: (role: Role) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const subscribeNoop = () => () => {};

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const role = useSyncExternalStore(authService.subscribeToRole, authService.readStoredRole, () => null);
  // Flips to true in the same post-hydration render that reads the real
  // role, so "signed out" during hydration is never mistaken for real.
  const isReady = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const value = useMemo<AuthContextValue>(() => {
    const session = authService.sessionForRole(role);
    return {
      isReady,
      user: session?.user ?? null,
      role: session?.role ?? null,
      isSignedIn: Boolean(session),
      signInWithGoogle: authService.signInWithGoogle,
      signOut: async () => {
        await authService.signOut();
        // Nothing cached for the previous account should outlive it.
        queryClient.clear();
      },
    };
  }, [role, isReady, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
