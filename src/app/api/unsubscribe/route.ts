import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { isValidUnsubscribe } from '@/server/messaging';

// The link in every marketing email: ?u=<user id>&t=<signed token>, so no sign-in
// is needed. Mail apps' one-click unsubscribe POSTs here directly; the
// /unsubscribe page POSTs when the student presses its button (a GET never
// unsubscribes, since link scanners open every link).
export const POST = route(
  async (req) => {
    const params = searchParams(req);
    const { u, t } = z.object({ u: z.string().min(1), t: z.string().min(1) }).parse({ u: params.get('u'), t: params.get('t') });
    if (!isValidUnsubscribe(u, t)) throw new ApiError(400, 'This unsubscribe link is not valid');
    await prisma.user.updateMany({ where: { id: u }, data: { marketingOptIn: false, marketingOptInAt: null } });
    return { ok: true };
  },
  { public: true }
);
