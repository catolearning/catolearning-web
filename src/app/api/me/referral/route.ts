import type { MyReferral } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { ApiError } from '@/api/errors';
import { route } from '@/server/guard';
import { REWARD_PERCENT, referralCodeFor } from '@/server/coupons';

// The student's referral code (made on first visit) and the rewards it earned.
export const GET = route(
  async (_req, { caller }): Promise<MyReferral> => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: caller!.id }, select: { id: true, name: true } });
    // An admin viewing as the student only looks: a code the student hasn't made yet isn't made for them
    // (the card then stays hidden).
    const existing = caller!.viewingAs ? await prisma.coupon.findUnique({ where: { referrerId: user.id } }) : null;
    if (caller!.viewingAs && !existing) throw new ApiError(404, 'No referral code yet');
    const code = existing ?? (await referralCodeFor(user));
    const [referredCount, rewards] = await Promise.all([
      prisma.payment.count({ where: { couponId: code.id, status: 'paid' } }),
      prisma.coupon.findMany({
        where: { ownerId: user.id },
        orderBy: { createdAt: 'desc' },
        select: { code: true, expiresAt: true, isActive: true, _count: { select: { payments: { where: { status: 'paid' } } } } },
      }),
    ]);
    return {
      code: code.code,
      friendDiscount: code.value,
      rewardPercent: REWARD_PERCENT,
      referredCount,
      rewards: rewards.map((r) => ({ code: r.code, expiresAt: r.expiresAt?.toISOString() ?? null, used: r._count.payments > 0, isActive: r.isActive })),
    };
  },
  { roles: ['student'] }
);

