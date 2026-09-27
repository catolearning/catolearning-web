// Public API of the auth feature — other code imports from '@/features/auth' only.
export { AuthProvider, useAuth } from './authStore';
export { SignInModalProvider, useSignInModal } from './components/SignInModal';
export { default as RequireRole } from './components/RequireRole';
export { useCurrentEducatorId, useScopedEducatorId, type PanelScope } from './useScopedEducator';
