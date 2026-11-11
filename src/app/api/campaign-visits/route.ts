import { z } from 'zod';
import { recordCampaignVisit } from '@/server/campaigns';
import { parseBody, route } from '@/server/guard';

// The browser reports arriving by a campaign link (once per tab session).
// Anyone can call it, so it only counts campaigns that exist and returns nothing.
export const POST = route(
  async (req) => {
    const { campaign } = await parseBody(req, z.object({ campaign: z.string().trim().min(1).max(80) }));
    await recordCampaignVisit(campaign);
  },
  { public: true }
);
