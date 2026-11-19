import 'server-only';
import { ApiError } from '@/api/errors';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import type { Coupon } from '@/generated/prisma/client';
import type { Prisma } from '@/generated/prisma/client';
import { idList, prisma } from './db';

// Referrals: a friend gets REFERRAL_DISCOUNT % off their first course with a
// student's code; each such sale gives the referrer a personal coupon for
// REWARD_PERCENT % off, valid REWARD_DAYS. No cash, so no payouts to track.
export const REFERRAL_DISCOUNT = 10;
export const REWARD_PERCENT = 20;
const REWARD_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

// Coupons are priced here and nowhere else: the checkout route and the
// preview route both call priceWithCoupon, so what the student is shown is
// what Razorpay charges. Uses are counted from paid payments only, so an
// abandoned checkout never uses up a code.

// Razorpay's smallest order; a coupon never makes a paid course free.
const MIN_AMOUNT = 1;
const round2 = (n: number) => Math.round(n * 100) / 100;

export const normalizeCode = (code: string | null | undefined) => (code ?? '').trim().toUpperCase();

type Priced = { listPrice: number; amount: number; coupon: Coupon | null };

/** What's being bought: a course at its own price, or a bundle (at its price for this student). */
export type PricedItem = { kind: 'course' | 'bundle' | 'test series' | 'live test series' | 'study material'; id: string; listPrice: number };
export const courseItem = (course: { id: string; coursePrice: number; discount: number }): PricedItem => ({ kind: 'course', id: course.id, listPrice: discountedPrice(course) });

export async function priceWithCoupon(
  item: PricedItem,
  rawCode: string | null | undefined,
  // Null for a signed-out visitor checking a code on the course page: the
  // per-student rules then wait for checkout, which always passes the student.
  studentId: string | null
): Promise<Priced> {
  const listPrice = round2(item.listPrice);
  const code = normalizeCode(rawCode);
  if (!code) return { listPrice, amount: listPrice, coupon: null };
  if (listPrice <= MIN_AMOUNT) throw new ApiError(400, "This price can't be lowered further");

  const coupon = await prisma.coupon.findUnique({ where: { code } });
  const now = new Date();
  // Someone else's personal coupon reads as not existing.
  if (!coupon || !coupon.isActive || (coupon.ownerId && coupon.ownerId !== studentId)) throw new ApiError(400, `${code} isn't a valid coupon code`);
  if (studentId && coupon.referrerId === studentId) throw new ApiError(400, 'Share your referral code with friends; it can’t be used on your own purchases');
  if (coupon.startsAt && coupon.startsAt > now) throw new ApiError(400, `${code} isn't active yet`);
  if (coupon.expiresAt && coupon.expiresAt < now) throw new ApiError(400, `${code} has expired`);
  // A coupon's list can name courses, bundles, (live) test series and study materials; empty means everything.
  const courseIds = idList(coupon.courseIds);
  if (courseIds.length && !courseIds.includes(item.id)) throw new ApiError(400, `${code} doesn't apply to this ${item.kind}`);

  const [used, usedByStudent, boughtBefore] = await Promise.all([
    coupon.maxUses == null ? 0 : prisma.payment.count({ where: { couponId: coupon.id, status: 'paid' } }),
    coupon.perUserOnce && studentId ? prisma.payment.count({ where: { couponId: coupon.id, studentId, status: 'paid' } }) : 0,
    // Only courses count: buying a test series doesn't use up a friend's referral discount.
    coupon.referrerId && studentId ? prisma.payment.count({ where: { studentId, status: 'paid', OR: [{ courseId: { not: null } }, { bundleId: { not: null } }] } }) : 0,
  ]);
  if (boughtBefore) throw new ApiError(400, 'Referral codes are for a student’s first course');
  if (coupon.maxUses != null && used >= coupon.maxUses) throw new ApiError(400, `${code} has been fully used`);
  if (usedByStudent) throw new ApiError(400, `You've already used ${code}`);

  const off = coupon.kind === 'percent' ? (listPrice * coupon.value) / 100 : coupon.value;
  return { listPrice, amount: Math.max(MIN_AMOUNT, round2(listPrice - off)), coupon };
}

/** Paid uses and revenue per coupon id (all coupons, or one). */
export async function couponStats(couponId?: string) {
  const groups = await prisma.payment.groupBy({
    by: ['couponId'],
    where: { status: 'paid', couponId: couponId ?? { not: null } },
    _count: { _all: true },
    _sum: { amount: true },
  });
  return new Map(groups.map((g) => [g.couponId!, { uses: g._count._all, revenue: g._sum.amount ?? 0 }]));
}

// ---- Referrals -------------------------------------------------------------

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomChars = (n: number) => Array.from({ length: n }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

/** The student's referral code, made on first request ("ANJALI7K2"). */
export async function referralCodeFor(user: { id: string; name: string | null }) {
  const existing = await prisma.coupon.findUnique({ where: { referrerId: user.id } });
  if (existing) return existing;
  const stem = (user.name ?? '').normalize('NFKD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'FRIEND';
  for (let i = 0; i < 5; i++) {
    try {
      return await prisma.coupon.create({
        data: { code: `${stem}${randomChars(3)}`, kind: 'percent', value: REFERRAL_DISCOUNT, perUserOnce: true, referrerId: user.id, label: 'Referral code' },
      });
    } catch (error) {
      // A code clash retries with new characters; the student's own code made meanwhile is returned.
      const mine = await prisma.coupon.findUnique({ where: { referrerId: user.id } });
      if (mine) return mine;
      if (i === 4) throw error;
    }
  }
  throw new ApiError(500, 'Could not create a referral code');
}

// Runs when a payment becomes paid (checkout, webhook, or an admin marking it
// paid), inside that transaction. Keyed on the payment, so running twice issues
// one reward. A refund switches off a reward that hasn't been used.
export async function syncReferralReward(tx: Prisma.TransactionClient, payment: { id: string; couponId: string | null; status: string }) {
  if (!payment.couponId) return;
  if (payment.status === 'refunded') {
    const reward = await tx.coupon.findUnique({ where: { rewardForPaymentId: payment.id }, select: { id: true } });
    if (reward && !(await tx.payment.count({ where: { couponId: reward.id, status: 'paid' } }))) {
      await tx.coupon.update({ where: { id: reward.id }, data: { isActive: false } });
    }
    return;
  }
  if (payment.status !== 'paid') return;
  const coupon = await tx.coupon.findUnique({ where: { id: payment.couponId }, select: { referrerId: true, code: true } });
  if (!coupon?.referrerId) return;
  // Already issued: a payment refunded and then paid again turns its reward back on.
  const issued = await tx.coupon.findUnique({ where: { rewardForPaymentId: payment.id }, select: { id: true, isActive: true } });
  if (issued) {
    if (!issued.isActive) await tx.coupon.update({ where: { id: issued.id }, data: { isActive: true } });
    return;
  }
  await tx.coupon.create({
    data: {
      code: `THANKS${randomChars(6)}`,
      kind: 'percent',
      value: REWARD_PERCENT,
      maxUses: 1,
      perUserOnce: true,
      expiresAt: new Date(Date.now() + REWARD_DAYS * DAY_MS),
      ownerId: coupon.referrerId,
      rewardForPaymentId: payment.id,
      label: `Referral reward (${coupon.code})`,
    },
  });
}
