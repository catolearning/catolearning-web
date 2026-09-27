import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { paymentInput } from '@/server/schemas';
import { paymentInclude, toPayment } from '@/server/serializers';

export const GET = route(
  async () => {
    const rows = await prisma.payment.findMany({ include: paymentInclude, orderBy: { createdAt: 'asc' } });
    return rows.map(toPayment);
  },
  { roles: ['admin'] }
);

// Manual records (offline payments, corrections). Checkout payments are
// created by /me/checkout.
export const POST = route(
  async (req) => {
    const input = await parseBody(req, paymentInput);
    return toPayment(await prisma.payment.create({ data: input, include: paymentInclude }));
  },
  { roles: ['admin'] }
);
