'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { loadTracking, readConsent, setConsent, subscribeConsent, trackingConfigured, trackPageView, type Consent } from '@/shared/lib/analytics';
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
      wasGranted.current = true;
      // Once the page has loaded and gone idle: the tags are ~200 KB of script, and they never need
      // to beat the page itself (a click on Yes still loads them at once, the page being loaded by then).
      let handle = 0;
      const load = () => {
        handle = window.requestIdleCallback ? window.requestIdleCallback(loadTracking, { timeout: 4000 }) : window.setTimeout(loadTracking, 1000);
      };
      if (document.readyState === 'complete') load();
      else window.addEventListener('load', load, { once: true });
      return () => {
        window.removeEventListener('load', load);
        if (window.cancelIdleCallback) window.cancelIdleCallback(handle);
        window.clearTimeout(handle);
      };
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
    <section className={styles.banner} aria-labelledby="cookie-title">
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3.5-3A3 3 0 0 1 14 5.5 3 3 0 0 1 12 3Z" />
            <circle cx="8.5" cy="10.5" r="1" fill="currentColor" />
            <circle cx="10.5" cy="15.5" r="1" fill="currentColor" />
            <circle cx="15.5" cy="14.5" r="1" fill="currentColor" />
          </svg>
        </span>
        <div>
          <p id="cookie-title" className={styles.title}>
            A quick question about cookies
          </p>
          <p className={styles.text}>
            May we use cookies from Google and Meta to see how people find us and which of our ads work? Nothing is loaded unless you say yes, and you can change
            your mind under Cookie settings at the bottom of any page.{' '}
            <Link href="/privacy#cookies" className={styles.link}>
              Read more
            </Link>
          </p>
        </div>
      </div>
      {/* The two answers look alike on purpose: neither is nudged. */}
      <div className={styles.actions}>
        <button type="button" className={styles.choice} onClick={() => setConsent('denied')}>
          No, thanks
        </button>
        <button type="button" className={styles.choice} onClick={() => setConsent('granted')}>
          Yes, that’s fine
        </button>
      </div>
    </section>
  );
}
