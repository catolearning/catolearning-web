import { syncAccessForPayment } from '@/server/access';
import { paymentProduct } from '@/server/bundles';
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

// Manual records (offline payments, corrections), for a course or a bundle.
// Checkout payments are created by /me/checkout. A paid record enrolls the student.
export const POST = route(
  async (req) => {
    const { courseId, bundleId, testSeriesId, liveSeriesId, ...input } = await parseBody(req, paymentInput);
    const product = await paymentProduct({ courseId, bundleId, testSeriesId, liveSeriesId });
    const row = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({ data: { ...input, ...product }, include: paymentInclude });
      await syncAccessForPayment(tx, payment);
      return payment;
    });
    return toPayment(row);
  },
  { roles: ['admin'] }
);
