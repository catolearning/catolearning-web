import { ApiError } from '@/api/errors';
import type { CampaignDetail } from '@/features/marketing/types';
import { binCampaign } from '@/server/bin';
import { campaignDays, campaignStats } from '@/server/campaigns';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { campaignPatch } from '@/server/schemas';
import { campaignInclude, toCampaign } from '@/server/serializers';

type Params = { id: string };

export const GET = route<Params>(
  async (_req, { params }): Promise<CampaignDetail> => {
    const row = await prisma.campaign.findUnique({ where: { id: params.id }, include: campaignInclude });
    if (!row) throw new ApiError(404, 'Campaign not found');
    const [stats, perDay] = await Promise.all([campaignStats([row]), campaignDays(row)]);
    return { ...toCampaign(row, stats.get(row.id)), ...perDay };
  },
  { roles: ['admin'] }
);

export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, campaignPatch);
    if (input.slug) {
      const clash = await prisma.campaign.findUnique({ where: { slug: input.slug }, select: { id: true } });
      if (clash && clash.id !== params.id) throw new ApiError(409, `Another campaign already uses the link name ${input.slug}`);
    }
    const row = await prisma.campaign.update({ where: { id: params.id }, data: input, include: campaignInclude });
    return toCampaign(row, (await campaignStats([row])).get(row.id));
  },
  { roles: ['admin'] }
);

export const DELETE = route<Params>(async (_req, { params, caller }) => binCampaign(params.id, caller), { roles: ['admin'] });
