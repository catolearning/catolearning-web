// Expense types as the frontend receives them from the API.

export type PaymentMethodKind = 'upi' | 'card' | 'bank' | 'cash' | 'other';

export interface Expense {
  _id: string;
  /** YYYY-MM-DD, India's date. */
  day: string;
  amount: number;
  category: string;
  vendor: string;
  paymentMethod: PaymentMethodKind | '';
  reference: string;
  note: string;
  createdAt: string;
}

export type ExpenseInput = Omit<Expense, '_id' | 'createdAt'>;

/** One month's money in and out (India's calendar month). */
export interface MonthTotals {
  /** YYYY-MM */
  month: string;
  /** Paid payments (refunds excluded). */
  revenue: number;
  /** Expenses recorded on this page. */
  expenses: number;
  /** Ad spend entered on Campaigns. */
  adSpend: number;
}

export interface ExpenseSummary {
  /** The last 24 months, oldest first, ending with the current month. */
  months: MonthTotals[];
}
