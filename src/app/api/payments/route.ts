import { syncAccessForPayment } from '@/server/access';
import { notifyEnrollment } from '@/server/messaging';
import { paymentProduct } from '@/server/bundles';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { paymentInput } from '@/server/schemas';
import { pageRequest, since, type PageRequest } from '@/server/paging';
import { paymentInclude, toPayment } from '@/server/serializers';
import type { Prisma } from '@/generated/prisma/client';

// The Payments page's search (each word somewhere: student, payer details, what was bought, coupon,
// Razorpay id) and filters, as the browser used to apply them.
function paymentsWhere({ words, get }: PageRequest): Prisma.PaymentWhereInput {
  const product = get('course');
  const coupon = get('coupon');
  const contains = (w: string) => ({ contains: w });
  return {
    AND: [
      ...words.map((w) => ({
        OR: [
          { student: { name: contains(w) } },
          { student: { email: contains(w) } },
          { payerContact: contains(w) },
          { payerEmail: contains(w) },
          { couponCode: contains(w) },
          { razorpayPaymentId: contains(w) },
          { paymentDetail: contains(w) },
          { course: { courseTitle: contains(w) } },
          { bundle: { title: contains(w) } },
          { testSeries: { title: contains(w) } },
          { liveSeries: { title: contains(w) } },
          { studyMaterial: { title: contains(w) } },
        ],
      })),
      get('status') ? { status: get('status') as Prisma.EnumPaymentStatusFilter['equals'] } : {},
      get('method') ? { method: get('method') as Prisma.EnumPaymentMethodFilter['equals'] } : {},
      product.startsWith('bundle:')
        ? { bundleId: product.slice(7) }
        : product.startsWith('series:')
          ? { testSeriesId: product.slice(7) }
          : product.startsWith('live:')
            ? { liveSeriesId: product.slice(5) }
            : product.startsWith('material:')
              ? { studyMaterialId: product.slice(9) }
              : product
              ? { courseId: product }
              : {},
      coupon === 'yes' ? { couponCode: { not: null } } : coupon === 'no' ? { couponCode: null } : coupon ? { couponCode: coupon } : {},
      since(get('date')) ? { createdAt: { gte: since(get('date')) } } : {},
    ],
  };
}

// Every payment, or (with ?page=) one page of them, newest first, searched and filtered by the server.
export const GET = route(
  async (req) => {
    const paging = pageRequest(req);
    if (!paging) return (await prisma.payment.findMany({ include: paymentInclude, orderBy: { createdAt: 'asc' } })).map(toPayment);
    const where = paymentsWhere(paging);
    const [rows, total, all, coupons] = await Promise.all([
      prisma.payment.findMany({ where, include: paymentInclude, orderBy: { createdAt: 'desc' }, skip: paging.skip, take: paging.size }),
      prisma.payment.count({ where }),
      prisma.payment.count(),
      prisma.payment.groupBy({ by: ['couponCode'], where: { couponCode: { not: null } }, orderBy: { couponCode: 'asc' } }),
    ]);
    return { rows: rows.map(toPayment), total, all, couponCodes: coupons.flatMap((c) => c.couponCode ?? []) };
  },
  { roles: ['admin'] }
);

// Manual records (offline payments, corrections), for a course or a bundle.
// Checkout payments are created by /me/checkout. A paid record enrolls the student.
export const POST = route(
  async (req) => {
    const { courseId, bundleId, testSeriesId, liveSeriesId, studyMaterialId, ...input } = await parseBody(req, paymentInput);
    const product = await paymentProduct({ courseId, bundleId, testSeriesId, liveSeriesId, studyMaterialId });
    const row = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({ data: { ...input, ...product }, include: paymentInclude });
      await syncAccessForPayment(tx, payment);
      return payment;
    });
    // A paid record is an enrollment: admins who asked hear about it.
    if (row.status === 'paid') void notifyEnrollment(row.id, 'admin');
    return toPayment(row);
  },
  { roles: ['admin'] }
);
