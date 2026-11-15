import 'server-only';
import { account as bunnyGet } from './bunnyStats';
import { istDay } from './campaigns';
import { prisma } from './db';
import { get as doGet } from './digitalocean';

// Adds DigitalOcean's monthly invoices and bunny.net's prepaid top-ups to Expenses by themselves,
// converted to rupees at the ECB rate on the bill's date (frankfurter.dev, no key), with the
// original amount, rate and the bill's breakdown in the note. Bunny is prepaid, so the money
// spent is each top-up when it's paid (its monthly usage comes out of that credit and is shown on
// the Bunny page, not added again). Each bill is handled once (ExpenseImport), so an expense an
// admin deletes isn't added back. Runs after requests at most every 6 hours, or from "Check now".

const RUN_EVERY_MS = 6 * 60 * 60 * 1000;
let lastRun = 0;

const rates = new Map<string, number>();
/** Rupees per US dollar on a day (the ECB's rate; the last working day's on weekends). */
async function usdToInr(day: string) {
  const hit = rates.get(day);
  if (hit) return hit;
  const res = await fetch(`https://api.frankfurter.dev/v1/${day}?from=USD&to=INR`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Exchange rate service answered ${res.status}`);
  const rate = ((await res.json()) as { rates?: { INR?: number } }).rates?.INR;
  if (!rate) throw new Error('No dollar-to-rupee rate for that day');
  rates.set(day, rate);
  return rate;
}

const monthName = (period: string) => new Date(`${period}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const usd = (n: number) => `US$${n.toFixed(2)}`;
const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

interface Bill {
  externalId: string;
  day: string;
  usd: number;
  vendor: string;
  category: string;
  reference: string;
  /** What the bill was for; the conversion is added after it. */
  detail: string;
  source: 'digitalocean' | 'bunny';
}

const handled = async (externalId: string) => Boolean(await prisma.expenseImport.findUnique({ where: { externalId } }));

async function digitalOceanBills(): Promise<Bill[]> {
  const { invoices = [] } = await doGet<{ invoices?: { invoice_uuid: string; invoice_id: string; invoice_period: string; amount: string }[] }>('/customers/my/invoices?per_page=100');
  const bills: Bill[] = [];
  for (const inv of invoices) {
    const amount = Number(inv.amount);
    if (!(amount > 0)) continue;
    const externalId = `do:invoice:${inv.invoice_id}`;
    if (await handled(externalId)) continue;
    // The breakdown (Droplets, tax…) for the note.
    const summary = await doGet<{ issue_date?: string; product_charges?: { items?: { name: string; amount: string }[] }; taxes?: { amount?: string } }>(
      `/customers/my/invoices/${inv.invoice_uuid}/summary`
    );
    const tax = Number(summary.taxes?.amount);
    const parts = [...(summary.product_charges?.items ?? []).map((p) => `${p.name} ${usd(Number(p.amount))}`), ...(tax ? [`tax ${usd(tax)}`] : [])];
    bills.push({
      externalId,
      day: (summary.issue_date ?? `${inv.invoice_period}-28`).slice(0, 10),
      usd: amount,
      vendor: 'DigitalOcean',
      category: 'Server & hosting',
      reference: inv.invoice_id,
      detail: `DigitalOcean invoice for ${monthName(inv.invoice_period)}${parts.length ? `: ${parts.join(', ')}` : ''}.`,
      source: 'digitalocean',
    });
  }
  return bills;
}

// Bunny's billing record types that are money paid in (PayPal, Bitcoin, card, bank transfer);
// monthly usage, refunds, coupons and affiliate credit aren't spending.
const PAID_TYPES = new Set([0, 1, 2, 6]);

async function bunnyBills(): Promise<Bill[]> {
  const billing = await bunnyGet<{ BillingRecords?: { Id: number; PaymentId?: string; Amount: number; Timestamp: string; Type: number }[] }>('/billing');
  const bills: Bill[] = [];
  for (const r of billing.BillingRecords ?? []) {
    if (!PAID_TYPES.has(r.Type) || !(r.Amount > 0)) continue;
    const externalId = `bunny:payment:${r.Id}`;
    if (await handled(externalId)) continue;
    bills.push({
      externalId,
      day: istDay(new Date(`${r.Timestamp}Z`)),
      usd: r.Amount,
      vendor: 'bunny.net',
      category: 'Video & file storage',
      reference: r.PaymentId ?? String(r.Id),
      detail: 'bunny.net prepaid credit. Video streaming, PDF storage and bandwidth are taken from it each month (see Admin → Bunny).',
      source: 'bunny',
    });
  }
  return bills;
}

export interface ImportResult {
  added: number;
  /** What couldn't be checked, in plain words. */
  problems: string[];
}

export async function importProviderExpenses(): Promise<ImportResult> {
  lastRun = Date.now();
  const result: ImportResult = { added: 0, problems: [] };
  const sources: [string, boolean, () => Promise<Bill[]>][] = [
    ['DigitalOcean', Boolean(process.env.DIGITALOCEAN_TOKEN), digitalOceanBills],
    ['bunny.net', Boolean(process.env.BUNNY_ACCOUNT_API_KEY), bunnyBills],
  ];
  for (const [name, ready, load] of sources) {
    if (!ready) continue;
    let bills: Bill[] = [];
    try {
      bills = await load();
    } catch (error) {
      result.problems.push(`${name}: ${error instanceof Error ? error.message : 'couldn’t read the bills'}`);
      continue;
    }
    for (const bill of bills) {
      try {
        const rate = await usdToInr(bill.day);
        await prisma.$transaction([
          prisma.expense.create({
            data: {
              day: new Date(`${bill.day}T00:00:00+05:30`),
              amount: Math.round(bill.usd * rate * 100) / 100,
              category: bill.category,
              vendor: bill.vendor,
              paymentMethod: 'card',
              reference: bill.reference,
              note: `${bill.detail} ${usd(bill.usd)} at ₹${rate.toFixed(2)} per dollar (ECB rate, ${dayLabel(bill.day)}). Added automatically.`,
              source: bill.source,
              externalId: bill.externalId,
              originalAmount: bill.usd,
              originalCurrency: 'USD',
              exchangeRate: rate,
            },
          }),
          prisma.expenseImport.create({ data: { externalId: bill.externalId } }),
        ]);
        result.added++;
      } catch (error) {
        // Left for the next run (e.g. no exchange rate yet); a duplicate means another run added it.
        if (!String(error).includes('Unique constraint')) result.problems.push(`${name} ${bill.reference}: ${error instanceof Error ? error.message : 'couldn’t add it'}`);
      }
    }
  }
  return result;
}

/** After requests, at most every 6 hours, never awaited. */
export function importProviderExpensesSoon() {
  if (Date.now() - lastRun < RUN_EVERY_MS || (!process.env.DIGITALOCEAN_TOKEN && !process.env.BUNNY_ACCOUNT_API_KEY)) return;
  lastRun = Date.now();
  void importProviderExpenses().catch((error) => console.error('provider expense import failed', error));
}
