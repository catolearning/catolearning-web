import type { ContactPrefs } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { contactInput } from '@/server/schemas';
import { normalizePhone } from '@/server/whatsapp';

const select = { id: true, role: true, phone: true, marketingOptIn: true, whatsappAskedAt: true } as const;

// The signed-in user's phone number and whether they want reminders and course updates, and whether to
// ask them once, after their first purchase, if they'd like updates on WhatsApp (with the number they
// paid with filled in).
async function prefsOf(user: { id: string; role: string; phone: string | null; marketingOptIn: boolean; whatsappAskedAt: Date | null }): Promise<ContactPrefs> {
  const settled = user.role !== 'student' || user.whatsappAskedAt != null || (user.marketingOptIn && user.phone != null);
  const paid = settled ? null : await prisma.payment.findFirst({ where: { studentId: user.id, status: 'paid' }, orderBy: { createdAt: 'desc' }, select: { payerContact: true } });
  return {
    phone: user.phone,
    marketingOptIn: user.marketingOptIn,
    askWhatsApp: Boolean(paid),
    suggestedPhone: user.phone ?? normalizePhone(paid?.payerContact) ?? null,
  };
}

export const GET = route(async (_req, { caller }) => prefsOf(await prisma.user.findUniqueOrThrow({ where: { id: caller!.id }, select })));

export const PATCH = route(async (req, { caller }) => {
  const { phone, marketingOptIn, whatsappAnswered } = await parseBody(req, contactInput);
  const current = await prisma.user.findUniqueOrThrow({ where: { id: caller!.id }, select });
  const user = await prisma.user.update({
    where: { id: caller!.id },
    data: {
      ...(phone !== undefined && { phone }),
      // When they agreed is kept as the record of consent.
      ...(marketingOptIn !== undefined && marketingOptIn !== current.marketingOptIn && { marketingOptIn, marketingOptInAt: marketingOptIn ? new Date() : null }),
      // The after-purchase question, answered either way: it isn't asked again.
      ...(whatsappAnswered && { whatsappAskedAt: new Date() }),
    },
    select,
  });
  return prefsOf(user);
});
