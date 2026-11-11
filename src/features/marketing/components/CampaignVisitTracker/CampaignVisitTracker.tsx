'use client';

import { useEffect } from 'react';
import { useRecordVisit } from '@/features/marketing/queries/campaigns';

// Counts arrivals by a campaign link (?utm_campaign=…) for the Campaigns page:
// once per campaign per tab session, so reloads and back-and-forth don't add up.
// The server ignores campaigns it doesn't know. Renders nothing.
export default function CampaignVisitTracker() {
  const { mutate: recordVisit } = useRecordVisit();
  useEffect(() => {
    try {
      const campaign = new URLSearchParams(window.location.search).get('utm_campaign')?.trim().toLowerCase();
      if (!campaign || campaign.length > 80) return;
      const key = `cl_visit:${campaign}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
      recordVisit(campaign);
    } catch {
      // Storage blocked: the visit just isn't counted.
    }
  }, [recordVisit]);
  return null;
}
