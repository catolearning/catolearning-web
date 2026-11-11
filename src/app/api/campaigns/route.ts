import { ApiError } from '@/api/errors';
import { slugify } from '@/shared/lib/slug';
import { campaignStats } from '@/server/campaigns';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { campaignInput } from '@/server/schemas';
import { campaignInclude, toCampaign } from '@/server/serializers';

// Campaigns with what each brought in, newest first.
export const GET = route(
  async () => {
    const rows = await prisma.campaign.findMany({ orderBy: { createdAt: 'desc' }, include: campaignInclude });
    const stats = await campaignStats(rows);
    return rows.map((row) => toCampaign(row, stats.get(row.id)));
  },
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const { slug: typed, ...input } = await parseBody(req, campaignInput);
    const slug = typed || slugify(input.name).slice(0, 60).replace(/-+$/, '');
    if (slug.length < 2) throw new ApiError(400, 'Type a link name: lowercase letters, numbers and dashes');
    if (await prisma.campaign.findUnique({ where: { slug }, select: { id: true } })) throw new ApiError(409, `Another campaign already uses the link name ${slug}`);
    return toCampaign(await prisma.campaign.create({ data: { ...input, slug }, include: campaignInclude }));
  },
  { roles: ['admin'] }
);
