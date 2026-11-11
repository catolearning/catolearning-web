'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { loadTracking, readConsent, setConsent, subscribeConsent, trackingConfigured, trackPageView, type Consent } from '@/shared/lib/analytics';
import Button from '@/shared/ui/Button';
import styles from './Analytics.module.css';

// Pages where the banner would cover the work: the admin panel, the exam, the player and the reader.
const NO_BANNER = ['/admin', '/test/', '/player', '/read/'];

// Mounted once in the providers: asks for consent, loads the ad tags once given,
// and counts Meta page views on client-side navigation. Renders nothing when no
// tag id is configured. Both choices look the same, so neither is nudged.
export default function Analytics() {
  // 'pending' on the server and during hydration, so the banner never flashes in the HTML.
  const consent = useSyncExternalStore<Consent | 'pending'>(subscribeConsent, readConsent, () => 'pending');
  const pathname = usePathname();
  const wasGranted = useRef(false);
  const firstPath = useRef(pathname);

  useEffect(() => {
    if (!trackingConfigured) return;
    if (consent === 'granted') {
      loadTracking();
      wasGranted.current = true;
    } else if (consent !== 'pending' && wasGranted.current) {
      // Consent withdrawn: a reload drops the tags already running.
      window.location.reload();
    }
  }, [consent]);

  useEffect(() => {
    if (pathname !== firstPath.current) trackPageView();
    firstPath.current = '';
  }, [pathname]);

  if (!trackingConfigured || consent !== 'unset' || NO_BANNER.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <section className={styles.banner} aria-label="Cookie consent">
      <p className={styles.text}>
        We&apos;d like to use cookies from Google and Meta to see how visitors find us and measure our ads. Nothing is loaded unless you agree.{' '}
        <Link href="/privacy" className={styles.link}>
          Privacy policy
        </Link>
      </p>
      <div className={styles.actions}>
        <Button variant="secondary" size="sm" onClick={() => setConsent('denied')}>
          Decline
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setConsent('granted')}>
          Accept
        </Button>
      </div>
    </section>
  );
}
