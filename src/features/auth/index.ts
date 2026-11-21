// Public API of the auth feature — other code imports from '@/features/auth' only.
export { AuthProvider, useAuth } from './authStore';
export { SignInModalProvider, useSignInModal } from './components/SignInModal';
export { default as RequireRole } from './components/RequireRole';
// Admins' "View as student": the button (admin top bar, Students page) and the bar shown while it's on.
export { ViewAsBar, ViewAsButton } from './components/ViewAs';
