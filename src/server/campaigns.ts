import 'server-only';
import type { CampaignDetail, CampaignStats } from '@/features/marketing/types';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';

// A campaign is credited with what arrived by its link (utm_campaign = its
// slug, read from User.signupSource and Payment.source, the cl_src cookie),
// plus sales that used its coupon while it ran. A sale counts once even when
// both match. Visits are counted by the browser pinging /api/campaign-visits.

const IST_MS = 330 * 60 * 1000;
/** YYYY-MM-DD in India's time. */
export const istDay = (date: Date) => new Date(date.getTime() + IST_MS).toISOString().slice(0, 10);

type CampaignRow = { id: string; slug: string; couponId: string | null; startsAt: Date | null; endsAt: Date | null };

const campaignOf = (value: Prisma.JsonValue | null) =>
  value && typeof value === 'object' && !Array.isArray(value) && typeof value.campaign === 'string' ? value.campaign.toLowerCase() : null;

const inWindow = (c: CampaignRow, at: Date) => (!c.startsAt || at >= c.startsAt) && (!c.endsAt || at <= c.endsAt);

const EMPTY: CampaignStats = { visits: 0, signups: 0, sales: 0, revenue: 0, spend: 0 };

/** Everything credited to these campaigns: sign-ups and sales with their dates, visits and spend per day. */
async function credited(campaigns: CampaignRow[]) {
  const ids = campaigns.map((c) => c.id);
  const slugs = new Set(campaigns.map((c) => c.slug));
  const couponIds = campaigns.map((c) => c.couponId).filter((id): id is string => Boolean(id));
  const [users, payments, visits, spends] = await Promise.all([
    prisma.user.findMany({ where: { signupSource: { not: Prisma.DbNull } }, select: { signupSource: true, createdAt: true } }),
    prisma.payment.findMany({
      where: { status: 'paid', OR: [{ source: { not: Prisma.DbNull } }, ...(couponIds.length ? [{ couponId: { in: couponIds } }] : [])] },
      select: { id: true, amount: true, source: true, couponId: true, createdAt: true },
    }),
    prisma.campaignVisit.findMany({ where: { campaignId: { in: ids } } }),
    prisma.campaignSpend.findMany({ where: { campaignId: { in: ids } }, orderBy: { day: 'desc' } }),
  ]);
  const signups = users.filter((u) => slugs.has(campaignOf(u.signupSource) ?? ''));
  return { signups, payments, visits, spends };
}

const salesOf = (c: CampaignRow, payments: Awaited<ReturnType<typeof credited>>['payments']) =>
  payments.filter((p) => campaignOf(p.source) === c.slug || (c.couponId != null && p.couponId === c.couponId && inWindow(c, p.createdAt)));

export async function campaignStats(campaigns: CampaignRow[]): Promise<Map<string, CampaignStats>> {
  const { signups, payments, visits, spends } = await credited(campaigns);
  return new Map(
    campaigns.map((c) => {
      const sales = salesOf(c, payments);
      return [
        c.id,
        {
          visits: visits.filter((v) => v.campaignId === c.id).reduce((n, v) => n + v.count, 0),
          signups: signups.filter((u) => campaignOf(u.signupSource) === c.slug).length,
          sales: sales.length,
          revenue: sales.reduce((sum, p) => sum + p.amount, 0),
          spend: spends.filter((s) => s.campaignId === c.id).reduce((sum, s) => sum + s.amount, 0),
        },
      ];
    })
  );
}

/** One campaign's spend entries and its numbers per day (newest first), for its page. */
export async function campaignDays(c: CampaignRow): Promise<Pick<CampaignDetail, 'spends' | 'days'>> {
  const { signups, payments, visits, spends } = await credited([c]);
  const days = new Map<string, CampaignDetail['days'][number]>();
  const dayRow = (day: string) => {
    let row = days.get(day);
    if (!row) days.set(day, (row = { day, ...EMPTY }));
    return row;
  };
  for (const v of visits) dayRow(v.day).visits += v.count;
  for (const u of signups) dayRow(istDay(u.createdAt)).signups++;
  for (const p of salesOf(c, payments)) {
    const row = dayRow(istDay(p.createdAt));
    row.sales++;
    row.revenue += p.amount;
  }
  for (const s of spends) dayRow(istDay(s.day)).spend += s.amount;
  return {
    spends: spends.map((s) => ({ _id: s.id, day: istDay(s.day), amount: s.amount, note: s.note })),
    days: [...days.values()].sort((a, b) => b.day.localeCompare(a.day)),
  };
}

/** A visit by a campaign's link; unknown campaigns are ignored. */
export async function recordCampaignVisit(slug: string) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: slug.toLowerCase() }, select: { id: true } });
  if (!campaign) return;
  const day = istDay(new Date());
  await prisma.campaignVisit.upsert({
    where: { campaignId_day: { campaignId: campaign.id, day } },
    create: { campaignId: campaign.id, day, count: 1 },
    update: { count: { increment: 1 } },
  });
}
