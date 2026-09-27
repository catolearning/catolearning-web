import type { Role } from '@/types/entities';
import { writeStoredRole } from '@/api/mock/session';

// Backend: POST /auth/google (OAuth callback sets the session cookie),
// POST /auth/logout, GET /auth/me. The role then comes from the account,
// not the sign-in modal's picker.
//
// Session reads are synchronous (see store/authStore) so the signed-in UI
// renders without a loading flash; only sign-in/out are requests.

const SIGN_IN_DELAY_MS = 700;

export async function signInWithGoogle(role: Role): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, SIGN_IN_DELAY_MS));
  writeStoredRole(role);
}

export async function signOut(): Promise<void> {
  writeStoredRole(null);
}

export { readStoredRole, subscribeToRole, sessionForRole } from '@/api/mock/session';
