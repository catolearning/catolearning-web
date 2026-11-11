import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { couponPatch } from '@/server/schemas';
import { couponInclude, toCoupon } from '@/server/serializers';
import { binCoupon } from '@/server/bin';
import { couponStats } from '@/server/coupons';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { courseIds, ...input } = await parseBody(req, couponPatch);
    const row = await prisma.coupon.update({
      where: { id: params.id },
      data: { ...input, ...(courseIds && { courseIds: courseIds as Prisma.InputJsonValue }) },
      include: couponInclude,
    });
    return toCoupon(row, (await couponStats(row.id)).get(row.id));
  },
  { roles: ['admin'] }
);

// Payments that used it keep the code (Payment.couponCode); only the link is cleared.
export const DELETE = route<Params>(async (_req, { params, caller }) => binCoupon(params.id, caller), { roles: ['admin'] });
