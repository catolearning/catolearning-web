import type { PaymentMethodKind } from '@/features/expenses/types';

// The usual costs of running the platform; "Other" covers anything else.
export const EXPENSE_CATEGORIES = [
  'Server & hosting',
  'Video & file storage',
  'Email & messaging',
  'Payment gateway fees',
  'Software & tools',
  'Faculty & content',
  'Salaries & staff',
  'Office & equipment',
  'Marketing (other than ads)',
  'Domain & legal',
  'Taxes',
  'Other',
] as const;

export const PAYMENT_METHODS: { value: PaymentMethodKind; label: string }[] = [
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
];

const IST_MS = 330 * 60 * 1000;
/** Today's date in India, YYYY-MM-DD. */
export const todayInIndia = () => new Date(Date.now() + IST_MS).toISOString().slice(0, 10);

/** India's financial year (April to March) a YYYY-MM month falls in, e.g. "2026-27". */
export const financialYearOf = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
};
