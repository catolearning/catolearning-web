// Where a visitor came from, kept in a first-party cookie (cl_src) for 30 days
// so sign-up and checkout can record it for the admin marketing report.
// Only campaign tags and the referring site's host are kept, never full URLs.
// A visit with campaign tags (utm_*, ref, coupon) replaces the stored source;
// otherwise the first external referrer is kept.

export const ATTRIBUTION_COOKIE = 'cl_src';
const MAX_AGE = 30 * 24 * 60 * 60;
const TAGS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref', 'coupon'] as const;

export interface Attribution {
  source: string;
  medium?: string;
  campaign?: string;
  content?: string;
  ref?: string;
  coupon?: string;
  /** When it was captured (ISO). */
  at: string;
}

const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./;
const SOCIAL: Record<string, string> = {
  'youtube.com': 'youtube',
  'm.youtube.com': 'youtube',
  'youtu.be': 'youtube',
  'facebook.com': 'facebook',
  'm.facebook.com': 'facebook',
  'l.facebook.com': 'facebook',
  'instagram.com': 'instagram',
  'l.instagram.com': 'instagram',
  't.co': 'twitter',
  'x.com': 'twitter',
  'linkedin.com': 'linkedin',
  'lnkd.in': 'linkedin',
  'web.whatsapp.com': 'whatsapp',
  't.me': 'telegram',
};

const clean = (value: string | null) => value?.trim().slice(0, 80) || undefined;

function fromReferrer(referrer: string): Pick<Attribution, 'source' | 'medium'> | null {
  let host: string;
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
  if (!host || host === window.location.hostname.replace(/^www\./, '')) return null;
  if (SOCIAL[host]) return { source: SOCIAL[host], medium: 'social' };
  if (SEARCH.test(host)) return { source: host.split('.').find((part) => SEARCH.test(`${part}.`)) ?? host, medium: 'organic' };
  return { source: host, medium: 'referral' };
}

const readCookie = () => document.cookie.split('; ').find((c) => c.startsWith(`${ATTRIBUTION_COOKIE}=`));

/** Runs once per page load, in the browser. */
export function captureAttribution() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tags = Object.fromEntries(TAGS.map((tag) => [tag, clean(params.get(tag))]));
    const tagged = TAGS.some((tag) => tags[tag]);
    const referred = fromReferrer(document.referrer);
    if (!tagged && (readCookie() || !referred)) return;

    const value: Attribution = tagged
      ? {
          source: tags.utm_source ?? (tags.ref ? 'referral' : referred?.source ?? 'direct'),
          medium: tags.utm_medium ?? (tags.ref ? 'referral' : referred?.medium),
          campaign: tags.utm_campaign,
          content: tags.utm_content,
          ref: tags.ref,
          coupon: tags.coupon?.toUpperCase(),
          at: new Date().toISOString(),
        }
      : { ...referred!, at: new Date().toISOString() };
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${ATTRIBUTION_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Cookies blocked: the visit just goes unattributed.
  }
}

/** The coupon code from the link the visitor arrived by (e.g. a friend's referral link), if any. */
export function storedCoupon(): string | undefined {
  try {
    const raw = readCookie()?.slice(ATTRIBUTION_COOKIE.length + 1);
    return raw ? (JSON.parse(decodeURIComponent(raw)) as Attribution).coupon : undefined;
  } catch {
    return undefined;
  }
}
