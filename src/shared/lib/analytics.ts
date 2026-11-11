// Ad and analytics tags: Google Analytics 4, Google Ads and the Meta Pixel.
// Each is on only when its NEXT_PUBLIC_ id is set, and none loads until the
// visitor accepts the cookie banner (India's DPDP Act wants consent first).
// Declining, or never answering, loads nothing. `track` is safe to call any
// time: before consent it does nothing.

export const TRACKING = {
  gaId: process.env.NEXT_PUBLIC_GA_ID || '',
  adsId: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || '',
  adsPurchaseLabel: process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL || '',
  adsSignupLabel: process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL || '',
  pixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID || '',
};

export const trackingConfigured = Boolean(TRACKING.gaId || TRACKING.adsId || TRACKING.pixelId);

// ---- Consent (a first-party cookie, so the server could read it too) -------

const CONSENT_COOKIE = 'cl_consent';
const CONSENT_DAYS = 180;
export type Consent = 'granted' | 'denied' | 'unset';

export function readConsent(): Consent {
  try {
    const value = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`))?.[1];
    return value === 'granted' || value === 'denied' ? value : 'unset';
  } catch {
    return 'unset';
  }
}

const listeners = new Set<() => void>();
export const subscribeConsent = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setConsent(value: 'granted' | 'denied' | 'unset') {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie =
      value === 'unset'
        ? `${CONSENT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
        : `${CONSENT_COOKIE}=${value}; Max-Age=${CONSENT_DAYS * 86400}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Cookies blocked: the banner just shows again next time.
  }
  listeners.forEach((listener) => listener());
}

/** The footer's "Cookie settings": clears the answer so the banner asks again. */
export const reopenConsent = () => setConsent('unset');

// ---- Loading the tags --------------------------------------------------------

type Gtag = (...args: unknown[]) => void;
type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[]; push: unknown; loaded: boolean; version: string };
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const addScript = (src: string) => {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
};

let loaded = false;

/** Loads the configured tags once, after consent. GA4 counts page views itself on client-side navigation. */
export function loadTracking() {
  if (loaded || !trackingConfigured) return;
  loaded = true;
  const googleId = TRACKING.gaId || TRACKING.adsId;
  if (googleId) {
    window.dataLayer = window.dataLayer || [];
    // gtag must push `arguments` itself, not an array.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag('consent', 'default', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
    window.gtag('js', new Date());
    if (TRACKING.gaId) window.gtag('config', TRACKING.gaId);
    if (TRACKING.adsId) window.gtag('config', TRACKING.adsId);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(googleId)}`);
  }
  if (TRACKING.pixelId && !window.fbq) {
    // Meta's stub: calls queue up until fbevents.js loads and takes over.
    const fbq = ((...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    }) as Fbq;
    fbq.queue = [];
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    window.fbq = fbq;
    window._fbq = fbq;
    addScript('https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', TRACKING.pixelId);
    fbq('track', 'PageView');
  }
}

/** Meta counts page views only when told; GA4 does its own. */
export const trackPageView = () => window.fbq?.('track', 'PageView');

// ---- Events --------------------------------------------------------------------

interface Item {
  id: string;
  name: string;
  /** What the buyer pays, in rupees. */
  price: number;
}

type TrackEvent =
  | { name: 'view_item'; item: Item }
  | { name: 'begin_checkout'; item: Item; coupon?: string }
  | { name: 'purchase'; item: Item; transactionId: string; coupon?: string }
  | { name: 'sign_up' }
  /** A student reached out (the WhatsApp button, a phone or email link). */
  | { name: 'contact'; method: 'whatsapp' | 'phone' | 'email' };

const META_EVENT = { view_item: 'ViewContent', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', sign_up: 'CompleteRegistration', contact: 'Contact' } as const;

// GA4's recommended e-commerce events, the matching Meta standard events, and
// Google Ads conversions for purchases and sign-ups when their labels are set.
export function track(event: TrackEvent) {
  if (!loaded) return;
  const item = 'item' in event ? event.item : null;
  const value = item ? { value: item.price, currency: 'INR' } : {};
  const transactionId = event.name === 'purchase' ? event.transactionId : undefined;
  const coupon = 'coupon' in event ? event.coupon : undefined;

  window.gtag?.('event', event.name, {
    ...value,
    ...(transactionId && { transaction_id: transactionId }),
    ...(coupon && { coupon }),
    ...(item && { items: [{ item_id: item.id, item_name: item.name, price: item.price, quantity: 1 }] }),
    ...(event.name === 'sign_up' && { method: 'Google' }),
    ...(event.name === 'contact' && { method: event.method }),
  });
  const label = event.name === 'purchase' ? TRACKING.adsPurchaseLabel : event.name === 'sign_up' ? TRACKING.adsSignupLabel : '';
  if (TRACKING.adsId && label) {
    window.gtag?.('event', 'conversion', { send_to: `${TRACKING.adsId}/${label}`, ...value, ...(transactionId && { transaction_id: transactionId }) });
  }
  window.fbq?.(
    'track',
    META_EVENT[event.name],
    item ? { ...value, content_ids: [item.id], content_name: item.name, content_type: 'product' } : {},
    // Meta drops a second Purchase with the same eventID.
    transactionId ? { eventID: transactionId } : undefined
  );
}
