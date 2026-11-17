import 'server-only';
import { ApiError } from '@/api/errors';
import type { Prisma } from '@/generated/prisma/client';
import { forgetCallers } from './sessionCache';

// Which Google account signs in to the educator panel as a profile. An admin types the email on
// the Educators page: an existing student becomes that educator, an unknown email gets an account
// ahead of time (Google sign-in links to it by email, like students added to a college). Clearing
// the email, or moving it to another person, makes the old account a student again.

/** Sets (email) or removes ('') the account that signs in as this educator. Run inside a transaction. */
export async function setEducatorAccount(tx: Prisma.TransactionClient, educator: { id: string; name: string }, email: string) {
  const current = await tx.user.findUnique({ where: { educatorId: educator.id }, select: { id: true, email: true } });
  if (current?.email === email) return;
  if (current) {
    await tx.user.update({ where: { id: current.id }, data: { role: 'student', educatorId: null } });
    forgetCallers(current.id);
  }
  if (!email) return;

  const target = await tx.user.findUnique({ where: { email }, select: { id: true, role: true, educatorId: true } });
  if (target?.role === 'admin') throw new ApiError(400, `${email} is an admin account. Use a different email for the educator.`);
  if (target?.educatorId && target.educatorId !== educator.id) throw new ApiError(409, `${email} already signs in as another educator`);
  if (target) {
    await tx.user.update({ where: { id: target.id }, data: { role: 'educator', educatorId: educator.id } });
    forgetCallers(target.id);
  } else {
    await tx.user.create({ data: { email, name: educator.name, role: 'educator', educatorId: educator.id } });
  }
}
