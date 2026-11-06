'use client';

import { useEffect } from 'react';
import Button from '@/shared/ui/Button';
import StatusPage from '@/shared/ui/StatusPage';

// Catches render errors below the root layout, so the fonts and styles still apply.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <StatusPage code="Error" title="Something went wrong" message="An unexpected error occurred. Try again, or come back in a few minutes.">
      <Button onClick={reset}>Try again</Button>
      <Button href="/" variant="secondary">
        Go home
      </Button>
    </StatusPage>
  );
}
