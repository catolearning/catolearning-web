import { ApiError } from '../errors';
import { ROLES, type Role, type Session } from '@/types/entities';
import { mockUser } from './seed';

// Mock session: the role picked in the sign-in modal is kept in
// localStorage, and every role resolves to the same seed account. A real
// backend replaces this with an httpOnly session cookie + GET /auth/me.

const STORAGE_KEY = 'catolearning_auth_role';
const listeners = new Set<() => void>();

export const readStoredRole = (): Role | null => {
  if (typeof window === 'undefined') return null;
  const role = window.localStorage.getItem(STORAGE_KEY);
  return ROLES.includes(role as Role) ? (role as Role) : null;
};

export const writeStoredRole = (role: Role | null) => {
  if (role) window.localStorage.setItem(STORAGE_KEY, role);
  else window.localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((listener) => listener());
};

export const subscribeToRole = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const sessionForRole = (role: Role | null): Session | null => (role ? { user: { ...mockUser }, role } : null);

// What a backend route does first: resolve the caller, or reject with 401.
export function requireSession(role?: Role): Session {
  const session = sessionForRole(readStoredRole());
  if (!session) throw new ApiError(401, 'Not signed in');
  if (role && session.role !== role) throw new ApiError(403, 'Forbidden');
  return session;
}
