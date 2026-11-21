import type { Campaign, CampaignStats } from '@/features/marketing/types';

export const SOURCES = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'google', label: 'Google' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'poster', label: 'Poster or flyer' },
  { value: 'newspaper', label: 'Newspaper or magazine' },
  { value: 'partner', label: 'Partner, influencer or coaching center' },
  { value: 'other', label: 'Other' },
];

export const MEDIUMS = [
  { value: 'paid', label: 'Paid ads' },
  { value: 'social', label: 'Free posts' },
  { value: 'message', label: 'Messages and groups' },
  { value: 'email', label: 'Email' },
  { value: 'print', label: 'Print (QR code)' },
  { value: 'referral', label: 'Partner or influencer' },
];

export const labelOf = (list: { value: string; label: string }[], value: string) => list.find((o) => o.value === value)?.label ?? value;

/** The link to share: the landing page with the campaign's tags, and its coupon so checkout applies it. */
export function campaignLink(c: Pick<Campaign, 'landingPath' | 'source' | 'medium' | 'slug' | 'couponCode'>, origin: string) {
  const url = new URL(c.landingPath || '/', origin);
  url.search = new URLSearchParams({
    utm_source: c.source,
    utm_medium: c.medium,
    utm_campaign: c.slug,
    ...(c.couponCode && { coupon: c.couponCode }),
  }).toString();
  return url.toString();
}

export function campaignStatus(c: Pick<Campaign, 'startsAt' | 'endsAt'>) {
  const now = Date.now();
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return { label: 'Scheduled', tone: 'info' } as const;
  if (c.endsAt && new Date(c.endsAt).getTime() < now) return { label: 'Ended', tone: 'neutral' } as const;
  return { label: 'Running', tone: 'success' } as const;
}

/** Revenue per rupee spent ("3.2×"), or null with no spend. */
export const returnOnSpend = (s: Pick<CampaignStats, 'revenue' | 'spend'>) => (s.spend > 0 ? s.revenue / s.spend : null);
export const formatReturn = (ratio: number | null) => (ratio == null ? '—' : `${ratio.toFixed(ratio < 10 ? 1 : 0)}×`);
