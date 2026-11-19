import { syncAccessForPayment } from '@/server/access';
import { paymentProduct } from '@/server/bundles';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { paymentPatch } from '@/server/schemas';
import { paymentInclude, toPayment } from '@/server/serializers';
import { notifyEnrollment } from '@/server/messaging';

type Params = { id: string };

// Changing the status to paid or refunded grants or removes course access.
export const PATCH = route<Params>(
  async (req, { params }) => {
    const { courseId, bundleId, testSeriesId, liveSeriesId, studyMaterialId, ...input } = await parseBody(req, paymentPatch);
    const product = await paymentProduct({ courseId, bundleId, testSeriesId, liveSeriesId, studyMaterialId });
    const row = await prisma.$transaction(async (tx) => {
      const before = await tx.payment.findUniqueOrThrow({ where: { id: params.id }, select: { status: true } });
      const payment = await tx.payment.update({ where: { id: params.id }, data: { ...input, ...product }, include: paymentInclude });
      // The edit form always sends the status; only an actual change counts.
      if (payment.status !== before.status) await syncAccessForPayment(tx, payment);
      return payment;
    });
    // Set to paid: an enrollment, so admins who asked hear about it (once per payment).
    if (row.status === 'paid') void notifyEnrollment(row.id, 'admin');
    return toPayment(row);
  },
  { roles: ['admin'] }
);

export const DELETE = route<Params>(
  async (_req, { params }) => {
    await prisma.payment.delete({ where: { id: params.id } });
  },
  { roles: ['admin'] }
);
