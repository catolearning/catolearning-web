import type { ReactNode } from 'react';
import { ToastProvider } from '@/shared/ui/Toast';
import { SignInModalProvider, AuthProvider, ViewAsBar } from '@/features/auth';
import { CampaignVisitTracker } from '@/features/marketing';
import QueryProvider from '@/shared/query/QueryProvider';
import AttributionCapture from '@/shared/ui/AttributionCapture';
import Analytics from '@/shared/ui/Analytics';

// App-wide context stack. Order matters: auth clears the query cache on
// sign-out, and the sign-in modal needs auth and toasts.
export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <QueryProvider>
        <AuthProvider>
          <SignInModalProvider>
            <AttributionCapture />
            <Analytics />
            <CampaignVisitTracker />
            <ViewAsBar />
            {children}
          </SignInModalProvider>
        </AuthProvider>
      </QueryProvider>
    </ToastProvider>
  );
}
