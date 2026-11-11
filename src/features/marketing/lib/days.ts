import type { FieldValue } from '@/shared/data-table/RecordDrawer';

// Dates are picked as whole days in India's time: a coupon or campaign starts
// at the start of its first day and ends at the end of its last.
const IST = '+05:30';
const IST_MS = 330 * 60_000;

/** "2026-11-12" for a date field. */
export const toDay = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(0, 10) : '');

export const fromDay = (day: FieldValue | undefined, endOfDay: boolean) => (day ? `${day}T${endOfDay ? '23:59:59' : '00:00:00'}${IST}` : null);

/** Today in India, for a date field's default. */
export const today = () => toDay(new Date().toISOString());
