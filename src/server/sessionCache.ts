import 'server-only';
import type { Permissions } from '@/shared/permissions';
import type { Role } from '@/shared/types';

// Who a session cookie belongs to, remembered for a few seconds: during an
// exam each student saves every few seconds, and looking the session up in
// the database every time was a large share of the server's work. Signing
// out, the one-device rule and any admin write drop entries at once; anything
// else (a session expiring) shows within SESSION_TTL_MS.

// Longer than the gap between a student's saves (about a minute), or the cache would always miss.
// Sign-out, the one-device rule and admin writes still drop entries at once.
const SESSION_TTL_MS = 120_000;
const MAX_ENTRIES = 20_000;

interface CachedCaller {
  id: string;
  role: Role;
  permissions: Permissions | null;
  educatorId: string | null;
}

const callers = new Map<string, { caller: CachedCaller; until: number }>();

export function cachedCaller(token: string): CachedCaller | undefined {
  const hit = callers.get(token);
  if (!hit) return undefined;
  if (hit.until > Date.now()) return hit.caller;
  callers.delete(token);
  return undefined;
}

export function rememberCaller(token: string, caller: CachedCaller) {
  if (callers.size >= MAX_ENTRIES) {
    const now = Date.now();
    for (const [key, entry] of callers) if (entry.until <= now) callers.delete(key);
    if (callers.size >= MAX_ENTRIES) callers.clear();
  }
  callers.set(token, { caller, until: Date.now() + SESSION_TTL_MS });
}

/** Forgets one user's sessions (signed out, or signed in elsewhere), or everyone's. */
export function forgetCallers(userId?: string) {
  if (!userId) return callers.clear();
  for (const [key, entry] of callers) if (entry.caller.id === userId) callers.delete(key);
}
