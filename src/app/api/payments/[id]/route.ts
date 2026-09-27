import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { paymentInput } from '@/server/schemas';
import { paymentInclude, toPayment } from '@/server/serializers';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const input = await parseBody(req, paymentInput.partial());
    return toPayment(await prisma.payment.update({ where: { id: params.id }, data: input, include: paymentInclude }));
  },
  { roles: ['admin'] }
);

export const DELETE = route<Params>(
  async (_req, { params }) => {
    await prisma.payment.delete({ where: { id: params.id } });
  },
  { roles: ['admin'] }
);
