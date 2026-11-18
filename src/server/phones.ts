import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './db';
import { normalizePhone } from './whatsapp';

// A student's phone numbers: the main one (User.phone, given at checkout, used for WhatsApp) and others
// an admin adds on Enrollments or Students (User.otherPhones), e.g. a parent's. All are saved normalised
// (+919847012345) and shown in the enrollment emails to admins.

export type PhoneEntry = { number: string; label: string };

/** The other numbers saved on a student, ignoring anything malformed. */
export function otherPhonesOf(json: Prisma.JsonValue | null | undefined): PhoneEntry[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((e) =>
    e && typeof e === 'object' && !Array.isArray(e) && typeof e.number === 'string' && e.number ? [{ number: e.number, label: typeof e.label === 'string' ? e.label : '' }] : []
  );
}

type Db = Pick<typeof prisma, 'user'>;

/**
 * Saves a student's numbers. 'replace' (editing them): what was sent becomes the list. 'add' (a new
 * enrollment): numbers are added to what they have; a main number they already have moves the new one
 * to the others. Left out (undefined): unchanged.
 */
export async function savePhones(db: Db, userId: string, input: { phone?: string | null; otherPhones?: PhoneEntry[] }, how: 'replace' | 'add') {
  if (input.phone === undefined && input.otherPhones === undefined) return;
  const current = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true, otherPhones: true } });
  let phone = current.phone;
  let others = otherPhonesOf(current.otherPhones);
  if (how === 'replace') {
    if (input.phone !== undefined) phone = input.phone;
    if (input.otherPhones !== undefined) others = input.otherPhones;
  } else {
    const added = [...(input.phone ? [{ number: input.phone, label: '' }] : []), ...(input.otherPhones ?? [])];
    for (const entry of added) {
      if (!phone) phone = entry.number;
      else if (entry.number !== phone && !others.some((o) => o.number === entry.number)) others = [...others, entry];
    }
  }
  // The main number never repeats in the others.
  const seen = new Set(phone ? [phone] : []);
  others = others.filter((o) => !seen.has(o.number) && (seen.add(o.number), true));
  await db.user.update({ where: { id: userId }, data: { phone, otherPhones: others } });
}

/**
 * A paid payment's number from Razorpay's form (Payment.payerContact) becomes the student's main number
 * when they have none, so admins see it on Students, Enrollments and the enrollment emails. It isn't
 * consent: WhatsApp updates still go only to students who asked for them.
 */
export async function adoptPayerPhone(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, select: { studentId: true, payerContact: true } });
  const phone = normalizePhone(payment?.payerContact);
  if (payment?.studentId && phone) await prisma.user.updateMany({ where: { id: payment.studentId, phone: null }, data: { phone } });
}
