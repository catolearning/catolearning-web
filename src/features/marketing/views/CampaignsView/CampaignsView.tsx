'use client';

import Link from 'next/link';
import { useBundles, useCourses, type Bundle, type ListedCourse } from '@/features/courses';
import { useUndoDelete } from '@/features/bin';
import { useCampaigns, useCreateCampaign, useDeleteCampaign, useUpdateCampaign } from '@/features/marketing/queries/campaigns';
import { useCoupons } from '@/features/marketing/queries/coupons';
import { campaignStatus, formatReturn, labelOf, MEDIUMS, returnOnSpend, SOURCES } from '@/features/marketing/lib/campaigns';
import { fromDay, toDay } from '@/features/marketing/lib/days';
import type { Campaign, CampaignInput, Coupon } from '@/features/marketing/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom, type ListFilter } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatCurrency, formatNumber } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './CampaignsView.module.css';

const NO_COUPON = 'none';

const COLUMNS: Column<Campaign>[] = [
  {
    key: 'name',
    label: 'Campaign',
    render: (row) => (
      <span className={styles.stack}>
        <Link href={`/admin/campaigns/${row._id}`} className={styles.name}>
          {row.name}
        </Link>
        <span className={styles.secondary}>{`${labelOf(SOURCES, row.source)} · ${labelOf(MEDIUMS, row.medium)}${row.couponCode ? ` · ${row.couponCode}` : ''}`}</span>
      </span>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row) => {
      const status = campaignStatus(row);
      return <Badge tone={status.tone}>{status.label}</Badge>;
    },
  },
  { key: 'visits', label: 'Visits', render: (row) => formatNumber(row.stats.visits) },
  { key: 'signups', label: 'Sign-ups', render: (row) => formatNumber(row.stats.signups) },
  { key: 'sales', label: 'Sales', render: (row) => formatNumber(row.stats.sales) },
  { key: 'revenue', label: 'Revenue', render: (row) => <span className={styles.nowrap}>{formatCurrency(row.stats.revenue)}</span> },
  { key: 'spend', label: 'Spend', render: (row) => <span className={styles.nowrap}>{formatCurrency(row.stats.spend)}</span> },
  { key: 'return', label: 'Return', render: (row) => <span className={styles.nowrap}>{formatReturn(returnOnSpend(row.stats))}</span> },
];

const fieldsFor = (courses: ListedCourse[], bundles: Bundle[], coupons: Coupon[]): FieldSchema[] => [
  { key: 'name', label: 'Name (e.g. "Paper 1 – Instagram – December")', type: 'text', required: true },
  { key: 'slug', label: 'Link name, shown in the link as utm_campaign (blank: made from the name)', type: 'text' },
  { key: 'source', label: 'Where it runs', type: 'select', required: true, options: SOURCES },
  { key: 'medium', label: 'Type', type: 'select', required: true, options: MEDIUMS },
  {
    key: 'landingPath',
    label: 'Link opens',
    type: 'select',
    required: true,
    options: [
      { value: '/', label: 'Home page' },
      { value: '/course-list', label: 'All courses' },
      { value: '/mock-tests', label: 'Free mock tests' },
      ...courses.filter((c) => c.isPublished || c.isComingSoon).map((c) => ({ value: `/course/${c.slug}`, label: c.courseTitle })),
      ...bundles.filter((b) => b.isPublished).map((b) => ({ value: `/bundles/${b.slug}`, label: `${b.title} (bundle)` })),
    ],
  },
  {
    key: 'couponId',
    label: 'Coupon (put in the link and applied at checkout)',
    type: 'select',
    options: [{ value: NO_COUPON, label: 'No coupon' }, ...coupons.map((c) => ({ value: c._id, label: c.label ? `${c.code} – ${c.label}` : c.code }))],
  },
  { key: 'startsAt', label: 'Starts on (blank: already running)', type: 'date' },
  { key: 'endsAt', label: 'Ends after (blank: no end date)', type: 'date' },
  // Text, so blank means no budget (number fields start at 0).
  { key: 'budget', label: 'Planned budget in ₹ (optional, for your reference)', type: 'text' },
  { key: 'notes', label: 'Notes (audience, ad text, who runs it…)', type: 'textarea' },
];

const formValues = (c: Campaign | null): Partial<FormValues> =>
  c
    ? {
        name: c.name,
        slug: c.slug,
        source: c.source,
        medium: c.medium,
        landingPath: c.landingPath,
        couponId: c.couponId ?? NO_COUPON,
        startsAt: toDay(c.startsAt),
        endsAt: toDay(c.endsAt),
        budget: c.budget == null ? '' : String(c.budget),
        notes: c.notes,
      }
    : { source: 'instagram', medium: 'paid', landingPath: '/', couponId: NO_COUPON, slug: '', budget: '', notes: '' };

function toInput(values: FormValues): CampaignInput {
  const budget = String(values.budget ?? '').replace(/[₹,\s]/g, '');
  const slug = String(values.slug ?? '').trim();
  return {
    name: String(values.name ?? ''),
    ...(slug && { slug }),
    source: String(values.source),
    medium: String(values.medium),
    landingPath: String(values.landingPath || '/'),
    couponId: values.couponId && values.couponId !== NO_COUPON ? String(values.couponId) : null,
    startsAt: fromDay(values.startsAt, false),
    endsAt: fromDay(values.endsAt, true),
    budget: budget ? Number(budget) : null,
    notes: String(values.notes ?? ''),
  };
}

// Every campaign with what it brought in: visits by its link, sign-ups, sales
// (by its link, or its coupon while it ran), revenue, the spend typed in for
// it, and revenue per rupee spent. Each campaign's page has its link and QR code.
// Running means inside its dates (an open end counts as still running).
const isRunning = (c: Campaign, now = Date.now()) => (!c.startsAt || new Date(c.startsAt).getTime() <= now) && (!c.endsAt || new Date(c.endsAt).getTime() >= now);

const campaignFilters = (campaigns: Campaign[]): ListFilter<Campaign>[] => [
  { id: 'source', label: 'Any source', options: optionsFrom(campaigns, (c) => c.source), test: (row, v) => row.source === v },
  { id: 'medium', label: 'Any medium', options: optionsFrom(campaigns, (c) => c.medium), test: (row, v) => row.medium === v },
  {
    id: 'running',
    label: 'Running or ended',
    options: [
      { value: 'running', label: 'Running now' },
      { value: 'ended', label: 'Ended' },
      { value: 'upcoming', label: 'Not started' },
    ],
    test: (row, v) =>
      v === 'running' ? isRunning(row) : v === 'ended' ? Boolean(row.endsAt && new Date(row.endsAt).getTime() < Date.now()) : Boolean(row.startsAt && new Date(row.startsAt).getTime() > Date.now()),
  },
  {
    id: 'sales',
    label: 'Any results',
    options: [
      { value: 'sales', label: 'Has sales' },
      { value: 'none', label: 'No sales yet' },
    ],
    test: (row, v) => (v === 'sales' ? row.stats.sales > 0 : row.stats.sales === 0),
  },
];

export default function CampaignsView() {
  const campaignsQuery = useCampaigns();
  const coursesQuery = useCourses();
  const couponsQuery = useCoupons('campaign');
  const bundlesQuery = useBundles();
  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[campaignsQuery, coursesQuery, couponsQuery, bundlesQuery]}>
      {(campaigns, courses, coupons, bundles) => {
        const spend = campaigns.reduce((sum, c) => sum + c.stats.spend, 0);
        const revenue = campaigns.reduce((sum, c) => sum + c.stats.revenue, 0);
        const sales = campaigns.reduce((sum, c) => sum + c.stats.sales, 0);
        return (
          <div className={styles.page}>
            <dl className={styles.totals}>
              <div className={styles.total}>
                <dt>Spent</dt>
                <dd>{formatCurrency(spend)}</dd>
              </div>
              <div className={styles.total}>
                <dt>Revenue from campaigns</dt>
                <dd>{formatCurrency(revenue)}</dd>
              </div>
              <div className={styles.total}>
                <dt>Sales</dt>
                <dd>{formatNumber(sales)}</dd>
              </div>
              <div className={styles.total}>
                <dt>Return on spend</dt>
                <dd>{formatReturn(returnOnSpend({ revenue, spend }))}</dd>
              </div>
            </dl>
            <p className={styles.intro}>
              Make a campaign for each ad, post or poster, share its link or QR code, and type in what you spend. A sale counts for a campaign when the buyer arrived
              by its link, or used its coupon while it ran.
            </p>
            <CrudCollection
              noun="Campaign"
              rows={campaigns}
              columns={COLUMNS}
              fields={fieldsFor(courses, bundles, coupons)}
              formValues={formValues}
              searchKeys={['name', 'slug', 'source', 'medium', 'notes', 'couponCode']}
              filters={campaignFilters(campaigns)}
              searchPlaceholder="Search campaign, source or coupon…"
              emptyLabel="No campaigns yet. Add one for your next ad, post or poster."
              onCreate={(values) => createCampaign.mutateAsync(toInput(values))}
              onUpdate={(id, values) => updateCampaign.mutateAsync({ id, input: toInput(values) })}
              onDelete={(id) => deleteCampaign.mutateAsync(id)}
              onDeleted={undoDelete}
              deleteText={{
                label: 'Delete',
                title: 'Delete this campaign?',
                message: 'It goes to the Bin with its spend for 7 days. Its links keep working; visits by them just aren’t counted meanwhile.',
                confirm: 'Delete',
              }}
            />
          </div>
        );
      }}
    </QueryState>
  );
}
