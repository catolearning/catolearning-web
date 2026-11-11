import type { ContactPrefs } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { contactInput } from '@/server/schemas';

const select = { phone: true, marketingOptIn: true } as const;

// The signed-in user's phone number and whether they want reminders and course updates.
export const GET = route(async (_req, { caller }): Promise<ContactPrefs> => prisma.user.findUniqueOrThrow({ where: { id: caller!.id }, select }));

export const PATCH = route(async (req, { caller }): Promise<ContactPrefs> => {
  const { phone, marketingOptIn } = await parseBody(req, contactInput);
  const current = await prisma.user.findUniqueOrThrow({ where: { id: caller!.id }, select });
  return prisma.user.update({
    where: { id: caller!.id },
    data: {
      ...(phone !== undefined && { phone }),
      // When they agreed is kept as the record of consent.
      ...(marketingOptIn !== undefined && marketingOptIn !== current.marketingOptIn && { marketingOptIn, marketingOptInAt: marketingOptIn ? new Date() : null }),
    },
    select,
  });
});
