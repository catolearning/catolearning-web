import { z } from 'zod';
import type { CouponRow, MarketingReport, SourceRow } from '@/features/marketing/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

const DAY_MS = 24 * 60 * 60 * 1000;
const UNKNOWN = 'direct / unknown';

type Source = { source?: string; medium?: string; campaign?: string } | null;
const sourceOf = (value: Prisma.JsonValue | null): Source => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Source) : null);

// Sign-ups, sales and revenue by where people came from (the cl_src cookie
// saved on User.signupSource and Payment.source), plus each coupon's sales.
export const GET = route(
  async (req): Promise<MarketingReport> => {
    // ?days=7|30|90… (default 30), or ?days=all.
    const param = new URL(req.url).searchParams.get('days');
    const days = param === 'all' ? null : z.coerce.number().int().min(1).max(3650).catch(30).parse(param ?? 30);
    const from = days ? new Date(Date.now() - days * DAY_MS) : null;
    const createdAt = from ? { gte: from } : undefined;

    const [users, payments] = await Promise.all([
      prisma.user.findMany({ where: { role: 'student', createdAt }, select: { signupSource: true } }),
      prisma.payment.findMany({ where: { status: 'paid', createdAt }, select: { amount: true, listPrice: true, couponCode: true, source: true } }),
    ]);

    const sources = new Map<string, SourceRow>();
    const rowFor = (value: Prisma.JsonValue | null) => {
      const s = sourceOf(value);
      const source = s?.source || UNKNOWN;
      const key = `${source}\u0000${s?.medium ?? ''}\u0000${s?.campaign ?? ''}`;
      let row = sources.get(key);
      if (!row) sources.set(key, (row = { source, medium: s?.medium ?? null, campaign: s?.campaign ?? null, signups: 0, purchases: 0, revenue: 0 }));
      return row;
    };
    for (const u of users) rowFor(u.signupSource).signups++;
    const coupons = new Map<string, CouponRow>();
    for (const p of payments) {
      const row = rowFor(p.source);
      row.purchases++;
      row.revenue += p.amount;
      if (p.couponCode) {
        const c = coupons.get(p.couponCode) ?? { code: p.couponCode, purchases: 0, revenue: 0, discountGiven: 0 };
        c.purchases++;
        c.revenue += p.amount;
        c.discountGiven += Math.max(0, (p.listPrice ?? p.amount) - p.amount);
        coupons.set(p.couponCode, c);
      }
    }

    const byValue = <T extends { revenue: number; purchases: number }>(a: T, b: T) => b.revenue - a.revenue || b.purchases - a.purchases;
    return {
      from: from?.toISOString() ?? null,
      totals: { signups: users.length, purchases: payments.length, revenue: payments.reduce((sum, p) => sum + p.amount, 0) },
      sources: [...sources.values()].sort((a, b) => byValue(a, b) || b.signups - a.signups),
      coupons: [...coupons.values()].sort(byValue),
    };
  },
  { roles: ['admin'] }
);
