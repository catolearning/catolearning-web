import { z } from 'zod';
import { parseBody, route } from '@/server/guard';
import { oneProduct, pricedProduct, productFields } from '@/server/checkoutItem';
import { priceWithCoupon } from '@/server/coupons';

// Shows the course, bundle, test series and checkout pages what a coupon does to the price.
// Same function as checkout, so the price matches. Public so visitors can check a
// code before signing in; the student's own rules apply once they're signed in.
// It only reveals what a shared code is for, and personal coupons read as invalid.
export const POST = route(
  async (req, { caller }) => {
    const { code, ...product } = await parseBody(
      req,
      z.object({ ...productFields, code: z.string().trim().min(1).max(40) }).refine(oneProduct, { message: 'Check a course, bundle or test series' })
    );
    const { item } = await pricedProduct(product, caller?.id ?? null);
    const { listPrice, amount, coupon } = await priceWithCoupon(item, code, caller?.id ?? null);
    return { code: coupon!.code, listPrice, amount, saved: Math.round((listPrice - amount) * 100) / 100 };
  },
  { public: true }
);
