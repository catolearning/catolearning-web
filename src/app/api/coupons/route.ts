import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { couponInput } from '@/server/schemas';
import { couponInclude, toCoupon } from '@/server/serializers';
import { couponStats } from '@/server/coupons';

const WHERE: Record<string, Prisma.CouponWhereInput> = {
  campaign: { referrerId: null, ownerId: null },
  referral: { referrerId: { not: null } },
  reward: { ownerId: { not: null } },
};

// ?type=campaign (default) | referral | reward.
export const GET = route(
  async (req) => {
    const type = z.enum(['campaign', 'referral', 'reward']).catch('campaign').parse(new URL(req.url).searchParams.get('type'));
    const [rows, stats] = await Promise.all([
      prisma.coupon.findMany({ where: WHERE[type], include: couponInclude, orderBy: { createdAt: 'desc' } }),
      couponStats(),
    ]);
    return rows.map((row) => toCoupon(row, stats.get(row.id)));
  },
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const { courseIds, ...input } = await parseBody(req, couponInput);
    const row = await prisma.coupon.create({ data: { ...input, courseIds: courseIds as Prisma.InputJsonValue }, include: couponInclude });
    return toCoupon(row);
  },
  { roles: ['admin'] }
);
