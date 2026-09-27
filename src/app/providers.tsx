import type { ReactNode } from 'react';
import { ToastProvider } from '@/shared/ui/Toast';
import { SignInModalProvider } from '@/features/auth/components/SignInModal';
import { AuthProvider } from '@/features/auth/authStore';
import QueryProvider from '@/shared/query/QueryProvider';

// App-wide context stack. Order matters: auth clears the query cache on
// sign-out, and the sign-in modal needs auth and toasts.
export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <QueryProvider>
        <AuthProvider>
          <SignInModalProvider>{children}</SignInModalProvider>
        </AuthProvider>
      </QueryProvider>
    </ToastProvider>
  );
}
