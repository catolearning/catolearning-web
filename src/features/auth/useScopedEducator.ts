'use client';

import { useAuth } from './authStore';

// Views shared by the admin and instructor panels take a `scope`.
export type PanelScope = 'admin' | 'instructor';

// The signed-in educator's id — an instructor account's user id is its
// educator id. Only meaningful inside the instructor panel, which
// RequireRole guarantees is signed in.
export function useCurrentEducatorId(): string {
  const { user } = useAuth();
  return user?._id ?? '';
}

// In the instructor panel everything is pinned to the signed-in educator;
// the admin panel sees everyone (null).
export function useScopedEducatorId(scope: PanelScope): string | null {
  const educatorId = useCurrentEducatorId();
  return scope === 'instructor' ? educatorId : null;
}
