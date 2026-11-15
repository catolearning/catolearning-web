'use client';

import { useMemo, useState } from 'react';
import { useUndoDelete } from '@/features/bin';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, financialYearOf, todayInIndia } from '@/features/expenses/lib/categories';
import { useCreateExpense, useDeleteExpense, useExpenseSummary, useExpenses, useImportProviderBills, useUpdateExpense } from '@/features/expenses/queries/expenses';
import Badge from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import type { Expense, ExpenseInput, MonthTotals } from '@/features/expenses/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import cx from '@/shared/lib/cx';
import { formatCurrency } from '@/shared/lib/format';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import styles from './ExpensesView.module.css';

const METHOD_LABEL = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label])) as Record<string, string>;
const monthName = (month: string, long = false) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: long ? 'long' : 'short', year: 'numeric' });
const dayLabel = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const money = (n: number) => formatCurrency(Math.round(n));

const COLUMNS: Column<Expense>[] = [
  { key: 'day', label: 'Date', render: (row) => <span className={styles.nowrap}>{dayLabel(row.day)}</span> },
  {
    key: 'vendor',
    label: 'Paid to',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.vendor}>
          {row.vendor || '—'}
          {row.source && <Badge tone="info">Added automatically</Badge>}
        </span>
        {row.note && <span className={styles.secondary}>{row.note}</span>}
      </span>
    ),
  },
  { key: 'category', label: 'Category' },
  {
    key: 'paymentMethod',
    label: 'Paid by',
    render: (row) => (
      <span className={styles.stack}>
        <span>{METHOD_LABEL[row.paymentMethod] ?? '—'}</span>
        {row.reference && <span className={styles.secondary}>{`Bill ${row.reference}`}</span>}
      </span>
    ),
  },
  {
    key: 'amount',
    label: 'Amount',
    render: (row) => (
      <span className={styles.stack}>
        <strong className={styles.nowrap}>{formatCurrency(row.amount)}</strong>
        {row.original && <span className={styles.secondary}>{`${row.original.currency} ${row.original.amount.toFixed(2)}`}</span>}
      </span>
    ),
  },
];

const FIELDS: FieldSchema[] = [
  { key: 'day', label: 'Date paid', type: 'date', required: true },
  { key: 'amount', label: 'Amount (₹)', type: 'number', required: true },
  { key: 'category', label: 'Category', type: 'select', required: true, options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })) },
  { key: 'vendor', label: 'Paid to (e.g. DigitalOcean, Bunny.net, a person’s name)', type: 'text' },
  { key: 'paymentMethod', label: 'Paid by', type: 'select', options: PAYMENT_METHODS },
  { key: 'reference', label: 'Bill or invoice number', type: 'text' },
  { key: 'note', label: 'Note (what it was for)', type: 'textarea' },
];

const formValues = (row: Expense | null): Partial<FormValues> =>
  row
    ? { day: row.day, amount: row.amount, category: row.category, vendor: row.vendor, paymentMethod: row.paymentMethod, reference: row.reference, note: row.note }
    : { day: todayInIndia(), amount: '', category: '', paymentMethod: 'upi' };

const toInput = (v: FormValues): ExpenseInput => ({
  day: String(v.day),
  amount: Number(v.amount),
  category: String(v.category),
  vendor: String(v.vendor ?? ''),
  paymentMethod: String(v.paymentMethod ?? '') as ExpenseInput['paymentMethod'],
  reference: String(v.reference ?? ''),
  note: String(v.note ?? ''),
});

type Period = 'thisMonth' | 'lastMonth' | 'year' | 'all';

/** The months a period covers, from the summary's 24 (newest last). */
function monthsOf(period: Period, months: MonthTotals[]) {
  const current = months.at(-1)!.month;
  if (period === 'thisMonth') return [current];
  if (period === 'lastMonth') return [months.at(-2)!.month];
  if (period === 'year') return months.map((m) => m.month).filter((m) => financialYearOf(m) === financialYearOf(current));
  return null;
}

// Money in, money out and what's left, for one period.
function Totals({ title, months }: { title: string; months: MonthTotals[] }) {
  const revenue = months.reduce((s, m) => s + m.revenue, 0);
  const spent = months.reduce((s, m) => s + m.expenses + m.adSpend, 0);
  const profit = revenue - spent;
  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle}>{title}</h3>
      <dl className={styles.figures}>
        <div>
          <dt>Money in</dt>
          <dd className={styles.in}>{money(revenue)}</dd>
        </div>
        <div>
          <dt>Spent</dt>
          <dd className={styles.out}>{money(spent)}</dd>
        </div>
        <div>
          <dt>{profit >= 0 ? 'Profit' : 'Loss'}</dt>
          <dd className={profit >= 0 ? styles.profit : styles.loss}>{money(Math.abs(profit))}</dd>
        </div>
      </dl>
    </div>
  );
}

// Where the money goes in the chosen period: one bar per category, ad spend included.
function Breakdown({ expenses, months }: { expenses: Expense[]; months: MonthTotals[] }) {
  const [period, setPeriod] = useState<Period>('year');
  const inPeriod = monthsOf(period, months);
  const rows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const e of expenses) if (!inPeriod || inPeriod.includes(e.day.slice(0, 7))) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
    const ads = months.filter((m) => !inPeriod || inPeriod.includes(m.month)).reduce((s, m) => s + m.adSpend, 0);
    if (ads) totals.set('Ads (from Campaigns)', ads);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [expenses, months, inPeriod]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  const top = rows[0]?.[1] ?? 0;
  return (
    <section className={styles.panel} aria-labelledby="breakdown">
      <div className={styles.panelHead}>
        <h2 id="breakdown" className={styles.panelTitle}>
          Where the money goes
        </h2>
        <div className={styles.periods} role="group" aria-label="Period">
          {(
            [
              ['thisMonth', 'This month'],
              ['lastMonth', 'Last month'],
              ['year', 'This financial year'],
              ['all', 'All time'],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={period === value} className={cx(styles.period, period === value && styles.periodOn)} onClick={() => setPeriod(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <ul className={styles.bars}>
          {rows.map(([category, amount]) => (
            <li key={category} className={styles.bar}>
              <span className={styles.barLabel}>{category}</span>
              <span className={styles.barTrack}>
                <span className={styles.barFill} style={{ transform: `scaleX(${top ? amount / top : 0})` }} />
              </span>
              <span className={styles.barValue}>
                {money(amount)}
                <span className={styles.secondary}>{` · ${Math.round((amount / total) * 100)}%`}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.secondary}>Nothing spent in this period yet.</p>
      )}
    </section>
  );
}

// The last 12 months: in, out, and what was left each month.
function MonthTable({ months }: { months: MonthTotals[] }) {
  const shown = months.slice(-12).reverse();
  return (
    <section className={styles.panel} aria-labelledby="by-month">
      <h2 id="by-month" className={styles.panelTitle}>
        Month by month
      </h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Money in</th>
              <th scope="col">Expenses</th>
              <th scope="col">Ads</th>
              <th scope="col">Profit</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => {
              const profit = m.revenue - m.expenses - m.adSpend;
              return (
                <tr key={m.month}>
                  <th scope="row">{monthName(m.month)}</th>
                  <td>{money(m.revenue)}</td>
                  <td>{money(m.expenses)}</td>
                  <td>{money(m.adSpend)}</td>
                  <td className={profit >= 0 ? styles.profit : styles.loss}>{`${profit < 0 ? '−' : ''}${money(Math.abs(profit))}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The expenses as a CSV file, for the accounts. */
function downloadCsv(expenses: Expense[]) {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    ['Date', 'Amount', 'Category', 'Paid to', 'Paid by', 'Bill number', 'Note'].map(cell).join(','),
    ...expenses.map((e) => [e.day, e.amount, e.category, e.vendor, METHOD_LABEL[e.paymentMethod] ?? '', e.reference, e.note].map(cell).join(',')),
  ];
  const url = URL.createObjectURL(new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `catolearning-expenses-${todayInIndia()}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

// Admin page: what the platform spends, and profit after it (money in is paid payments; ad spend
// comes from Campaigns, so it isn't typed twice).
export default function ExpensesView() {
  const expensesQuery = useExpenses();
  const summaryQuery = useExpenseSummary();
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const remove = useDeleteExpense();
  const undoDelete = useUndoDelete();
  const importBills = useImportProviderBills();
  const toast = useToast();
  const checkBills = () =>
    importBills.mutate(undefined, {
      onSuccess: ({ added, problems }) => {
        if (problems.length) toast.error(problems.join(' · '));
        else toast.success(added ? `Added ${added} new bill${added === 1 ? '' : 's'}` : 'No new bills');
      },
      onError: (e) => toast.error(e.message),
    });

  return (
    <QueryState queries={[expensesQuery, summaryQuery]}>
      {(expenses, summary) => {
        const { months } = summary;
        const current = months.at(-1)!.month;
        const fy = months.filter((m) => financialYearOf(m.month) === financialYearOf(current));
        return (
          <div className={styles.page}>
            <p className={styles.intro}>
              Record what the platform spends: server, Bunny, tools, staff and so on. Money in is every paid payment (refunds left out). Ad spend you enter on
              Campaigns is counted here too, so don&apos;t add it again. DigitalOcean invoices and bunny.net top-ups are added by themselves (a few hours after they
              appear), converted to rupees at that day&apos;s rate.
            </p>
            <div className={styles.cards}>
              <Totals title={monthName(current, true)} months={months.slice(-1)} />
              <Totals title={monthName(months.at(-2)!.month, true)} months={months.slice(-2, -1)} />
              <Totals title={`Financial year ${financialYearOf(current)}`} months={fy} />
            </div>
            <div className={styles.split}>
              <Breakdown expenses={expenses} months={months} />
              <MonthTable months={months} />
            </div>
            <section aria-labelledby="all-expenses">
              <div className={styles.listHead}>
                <h2 id="all-expenses" className={styles.panelTitle}>
                  All expenses
                </h2>
                <div className={styles.listActions}>
                  <Button variant="secondary" size="sm" onClick={checkBills} disabled={importBills.isPending}>
                    {importBills.isPending ? 'Checking…' : 'Check for new bills'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => downloadCsv(expenses)} disabled={!expenses.length}>
                    Download CSV
                  </Button>
                </div>
              </div>
              <CrudCollection
                noun="Expense"
                rows={expenses}
                columns={COLUMNS}
                fields={FIELDS}
                formValues={formValues}
                searchKeys={['vendor', 'category', 'note', 'reference']}
                searchText={(row) => `${row.amount} ${METHOD_LABEL[row.paymentMethod] ?? ''}`}
                filters={[
                  { id: 'category', label: 'Any category', options: optionsFrom(expenses, (e) => e.category), test: (row, v) => row.category === v },
                  {
                    id: 'month',
                    label: 'Any month',
                    options: optionsFrom(expenses, (e) => ({ value: e.day.slice(0, 7), label: monthName(e.day.slice(0, 7)) })),
                    test: (row, v) => row.day.startsWith(v),
                  },
                  { id: 'method', label: 'Paid any way', options: PAYMENT_METHODS, test: (row, v) => row.paymentMethod === v },
                ]}
                searchPlaceholder="Search who was paid, category, note or bill number…"
                emptyLabel="No expenses yet. Add the first one, e.g. this month's server bill."
                onCreate={(values) => create.mutateAsync(toInput(values))}
                onUpdate={(id, values) => update.mutateAsync({ id, input: toInput(values) })}
                onDelete={(id) => remove.mutateAsync(id)}
                onDeleted={undoDelete}
                deleteText={{ label: 'Delete', title: 'Delete this expense?', message: 'It goes to the Bin for 7 days.', confirm: 'Delete' }}
              />
            </section>
          </div>
        );
      }}
    </QueryState>
  );
}
