'use client';

import { reopenConsent, trackingConfigured } from '@/shared/lib/analytics';

// "Cookie settings" in the footer: asks the consent question again. Hidden when no tag is configured.
export default function CookieSettingsButton({ className }: { className?: string }) {
  if (!trackingConfigured) return null;
  return (
    <button type="button" className={className} onClick={reopenConsent}>
      Cookie settings
    </button>
  );
}
