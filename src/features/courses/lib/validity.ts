// How a course's validity reads to people: "6 months", "1 year", "18 months".
export function validityLabel(months: number) {
  if (months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`;
  return months === 1 ? '1 month' : `${months} months`;
}

/** Whether an enrollment's access has ended (null: it never does). */
export const hasEnded = (expiresAt: string | null | undefined, now = Date.now()) => Boolean(expiresAt && Date.parse(expiresAt) <= now);
