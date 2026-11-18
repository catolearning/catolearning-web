// A student's numbers in the admin forms: the others are edited as text, one per line, each
// optionally "Who: number" (the server checks and saves them, src/server/phones.ts).

type Entry = { number: string; label: string };

/** "+91 98470 12345" from a saved "+919847012345"; other countries' numbers as saved. */
export const readablePhone = (phone: string | null | undefined) => (phone && /^\+91\d{10}$/.test(phone) ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` : (phone ?? ''));

/** The other numbers as the form's text. */
export const phonesToText = (entries: Entry[]) => entries.map((e) => (e.label ? `${e.label}: ${readablePhone(e.number)}` : readablePhone(e.number))).join('\n');

/** Every number a student has, for search and lists. */
export const allPhonesText = (student: { phone: string | null; otherPhones: Entry[] }) =>
  [student.phone, ...student.otherPhones.map((e) => e.number)].filter(Boolean).flatMap((p) => [p!, readablePhone(p), p!.replace(/^\+91/, '')]).join(' ');

export const PHONE_FIELDS = [
  { key: 'phone', label: 'Phone (their main number, used for WhatsApp updates)', type: 'text' as const },
  {
    key: 'otherPhones',
    label: 'Other phone numbers (one per line; say whose, e.g. “Mother: 98470 12345”)',
    type: 'textarea' as const,
  },
];
