import 'server-only';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { ATTRIBUTION_COOKIE } from '@/shared/lib/attribution';

// The visitor's source from the cl_src cookie (shared/lib/attribution), checked
// and trimmed: the browser writes it, so it's treated as untrusted input.
const tag = z.string().trim().max(80).optional();
const attribution = z.object({
  source: z.string().trim().min(1).max(80),
  medium: tag,
  campaign: tag,
  content: tag,
  ref: tag,
  coupon: tag,
  at: z.string().max(40),
});

export async function readAttribution(): Promise<Prisma.InputJsonObject | null> {
  try {
    const raw = (await cookies()).get(ATTRIBUTION_COOKIE)?.value;
    if (!raw) return null;
    const parsed = attribution.safeParse(JSON.parse(raw));
    return parsed.success ? (JSON.parse(JSON.stringify(parsed.data)) as Prisma.InputJsonObject) : null;
  } catch {
    return null;
  }
}
