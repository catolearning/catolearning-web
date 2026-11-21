'use client';

import { useState } from 'react';
import { useBundles, useCourses, type Bundle, type ListedCourse } from '@/features/courses';
import { useLiveSeriesList, useTestSeriesList, type LiveSeries, type TestSeries } from '@/features/tests';
import { useStudyMaterials, type StudyMaterial } from '@/features/materials';
import { useUndoDelete } from '@/features/bin';
import { useCoupons, useCreateCoupon, useDeleteCoupon, useUpdateCoupon } from '@/features/marketing/queries/coupons';
import type { Coupon, CouponInput, CouponType } from '@/features/marketing/types';
import cx from '@/shared/lib/cx';
import { useToast } from '@/shared/ui/Toast';
import CollectionTable from '@/shared/data-table/CollectionTable';
import { dateFilter, optionsFrom, type ListFilter } from '@/shared/data-table/FilterBar';
import RecordDrawer from '@/shared/data-table/RecordDrawer';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { fromDay, toDay } from '@/features/marketing/lib/days';
import styles from './CouponsAdminView.module.css';

const ALL_COURSES = '';


const discountLabel = (c: Pick<Coupon, 'kind' | 'value'>) => (c.kind === 'percent' ? `${c.value}% off` : `${formatCurrency(c.value)} off`);

function statusOf(c: Coupon) {
  const now = Date.now();
  if (!c.isActive) return { label: 'Off', tone: 'neutral' } as const;
  if (c.expiresAt && new Date(c.expiresAt).getTime() < now) return { label: 'Expired', tone: 'neutral' } as const;
  if (c.maxUses != null && c.uses >= c.maxUses) return { label: 'Used up', tone: 'neutral' } as const;
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return { label: 'Scheduled', tone: 'info' } as const;
  return { label: 'Active', tone: 'success' } as const;
}

const STATUS_FILTER: ListFilter<Coupon> = {
  id: 'status',
  label: 'Any status',
  options: ['Active', 'Scheduled', 'Expired', 'Used up', 'Off'].map((s) => ({ value: s, label: s })),
  test: (row, v) => statusOf(row).label === v,
};

const USED_FILTER: ListFilter<Coupon> = {
  id: 'used',
  label: 'Used or unused',
  options: [
    { value: 'yes', label: 'Used at least once' },
    { value: 'no', label: 'Never used' },
  ],
  test: (row, v) => (v === 'yes' ? row.uses > 0 : row.uses === 0),
};

type Product = { value: string; label: string };

// Everything a coupon can be limited to: courses, bundles, test series, live test series and study materials.
const productsOf = (courses: ListedCourse[], bundles: Bundle[], series: TestSeries[], liveSeries: LiveSeries[], materials: StudyMaterial[]): Product[] => [
  ...courses.map((c) => ({ value: c._id, label: c.courseTitle })),
  ...bundles.map((b) => ({ value: b._id, label: `${b.title} (bundle)` })),
  ...series.map((s) => ({ value: s._id, label: `${s.title} (test series)` })),
  ...liveSeries.map((s) => ({ value: s._id, label: `${s.title} (live test series)` })),
  ...materials.map((m) => ({ value: m._id, label: `${m.title} (study material)` })),
];

// A coupon's list can name any of them by id, shown by title.
const columnsFor = (products: Product[]): Column<Coupon>[] => {
  const titles = new Map(products.map((p) => [p.value, p.label] as const));
  return [
    {
      key: 'code',
      label: 'Code',
      render: (row) => (
        <span className={styles.stack}>
          <code className={styles.code}>{row.code}</code>
          {row.label && <span className={styles.secondary}>{row.label}</span>}
        </span>
      ),
    },
    { key: 'value', label: 'Discount', render: (row) => <span className={styles.nowrap}>{discountLabel(row)}</span> },
    {
      key: 'courseIds',
      label: 'For',
      render: (row) => (row.courseIds.length ? row.courseIds.map((id) => titles.get(id) ?? 'Deleted item').join(', ') : 'Everything'),
    },
    { key: 'uses', label: 'Uses', render: (row) => <span className={styles.nowrap}>{row.maxUses == null ? row.uses : `${row.uses} / ${row.maxUses}`}</span> },
    { key: 'revenue', label: 'Revenue', render: (row) => <span className={styles.nowrap}>{formatCurrency(row.revenue)}</span> },
    { key: 'expiresAt', label: 'Ends', render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : 'Never') },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => {
        const status = statusOf(row);
        return <Badge tone={status.tone}>{status.label}</Badge>;
      },
    },
  ];
};

const fieldsFor = (products: Product[]): FieldSchema[] => [
  { key: 'code', label: 'Code (letters, numbers, - and _; students can type it in any case)', type: 'text', required: true },
  { key: 'label', label: 'Note for yourself (e.g. "YouTube – Paper 1 playlist")', type: 'text' },
  {
    key: 'kind',
    label: 'Discount type',
    type: 'select',
    required: true,
    options: [
      { value: 'percent', label: 'Percent off' },
      { value: 'flat', label: 'Rupees off' },
    ],
  },
  { key: 'value', label: 'Discount (applied after the course’s own discount)', type: 'number', required: true },
  {
    key: 'courseId',
    label: 'Works for',
    type: 'select',
    options: [{ value: ALL_COURSES, label: 'Everything: every course, bundle, series and study material' }, ...products],
  },
  // A text field so blank can mean unlimited (number fields start at 0).
  { key: 'maxUses', label: 'Total uses allowed (blank for unlimited)', type: 'text' },
  { key: 'perUserOnce', label: 'Once per student', type: 'toggle' },
  { key: 'startsAt', label: 'Starts on (blank for now)', type: 'date' },
  { key: 'expiresAt', label: 'Ends after (blank for never)', type: 'date' },
  { key: 'isActive', label: 'Active', type: 'toggle' },
];

const formValues = (c: Coupon | null): Partial<FormValues> =>
  c
    ? {
        code: c.code,
        label: c.label,
        kind: c.kind,
        value: c.value,
        courseId: c.courseIds[0] ?? ALL_COURSES,
        maxUses: c.maxUses == null ? '' : String(c.maxUses),
        perUserOnce: c.perUserOnce,
        startsAt: toDay(c.startsAt),
        expiresAt: toDay(c.expiresAt),
        isActive: c.isActive,
      }
    : { kind: 'percent', courseId: ALL_COURSES, perUserOnce: true, isActive: true };

function toInput(values: FormValues, current: Coupon | undefined): CouponInput {
  const maxUses = String(values.maxUses ?? '').trim();
  const courseId = String(values.courseId ?? ALL_COURSES);
  // The form picks one course or all; a coupon saved with several keeps them unless the pick changes.
  const keepCourses = current && current.courseIds.length > 1 && courseId === current.courseIds[0];
  return {
    code: String(values.code),
    label: String(values.label ?? ''),
    kind: values.kind === 'flat' ? 'flat' : 'percent',
    value: Number(values.value),
    courseIds: keepCourses ? current.courseIds : courseId ? [courseId] : [],
    maxUses: maxUses === '' ? null : Number(maxUses),
    perUserOnce: Boolean(values.perUserOnce),
    startsAt: fromDay(values.startsAt, false),
    expiresAt: fromDay(values.expiresAt, true),
    isActive: Boolean(values.isActive),
  };
}

const TABS: { type: CouponType; label: string; intro: string }[] = [
  { type: 'campaign', label: 'Your codes', intro: '' },
  {
    type: 'referral',
    label: 'Referral codes',
    intro: 'Each student gets one on their My Enrollments page. A friend gets a discount on their first course, and the student gets a reward coupon per sale.',
  },
  { type: 'reward', label: 'Referral rewards', intro: 'Personal one-use coupons given to students whose referral code made a sale. Only that student can use one.' },
];

// Referral codes and rewards are made by the system; admins can only switch one off (or back on).
function StudentCoupons({ type }: { type: Exclude<CouponType, 'campaign'> }) {
  const couponsQuery = useCoupons(type);
  const updateCoupon = useUpdateCoupon();
  const toast = useToast();
  const [editing, setEditing] = useState<Coupon | null>(null);
  const columns: Column<Coupon>[] = [
    {
      key: 'student',
      label: 'Student',
      render: (row) => (
        <span className={styles.stack}>
          <span>{row.student?.name || 'Unknown'}</span>
          <span className={styles.secondary}>{row.student?.email}</span>
        </span>
      ),
    },
    { key: 'code', label: 'Code', render: (row) => <code className={styles.code}>{row.code}</code> },
    { key: 'value', label: 'Discount', render: (row) => <span className={styles.nowrap}>{discountLabel(row)}</span> },
    { key: 'uses', label: type === 'referral' ? 'Friends who bought' : 'Used', render: (row) => (type === 'referral' ? row.uses : row.uses ? 'Yes' : 'No') },
    { key: 'revenue', label: 'Revenue', render: (row) => <span className={styles.nowrap}>{formatCurrency(row.revenue)}</span> },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => {
        const status = statusOf(row);
        return <Badge tone={status.tone}>{status.label}</Badge>;
      },
    },
  ];
  return (
    <QueryState queries={[couponsQuery]}>
      {(coupons) => (
        <>
          <CollectionTable
            // Each tab keeps its own page.
            pageKey={`${type}Page`}
            noun={type === 'referral' ? 'referral codes' : 'rewards'}
            columns={columns}
            rows={[...coupons].sort((a, b) => b.uses - a.uses)}
            searchKeys={['code']}
            searchText={(row) => `${row.student?.name ?? ''} ${row.student?.email ?? ''}`}
            filters={[STATUS_FILTER, USED_FILTER, dateFilter<Coupon>((row) => row.createdAt, 'Created any time')]}
            searchPlaceholder="Search code or student…"
            onEdit={setEditing}
            emptyLabel={type === 'referral' ? 'No student has opened their referral code yet.' : 'No rewards yet.'}
          />
          {editing && (
            <RecordDrawer
              key={editing._id}
              title={`${editing.code} (${editing.student?.name ?? 'student'})`}
              fields={[{ key: 'isActive', label: 'Active (switch off to stop it working)', type: 'toggle' }]}
              initialValues={{ isActive: editing.isActive }}
              isSaving={updateCoupon.isPending}
              onClose={() => setEditing(null)}
              onSubmit={async (values) => {
                try {
                  await updateCoupon.mutateAsync({ id: editing._id, input: { isActive: Boolean(values.isActive) } });
                  toast.success('Coupon updated');
                  setEditing(null);
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Couldn't save the coupon");
                }
              }}
            />
          )}
        </>
      )}
    </QueryState>
  );
}

// Admin list of discount codes, in three tabs: the admins' own codes, students' referral codes, and referral rewards.
export default function CouponsAdminView() {
  const [tab, setTab] = useState<CouponType>('campaign');
  const intro = TABS.find((t) => t.type === tab)?.intro;
  return (
    <>
      <div className={styles.tabs} role="group" aria-label="Coupon type">
        {TABS.map((t) => (
          <button key={t.type} type="button" aria-pressed={tab === t.type} className={cx(styles.tab, tab === t.type && styles.tabOn)} onClick={() => setTab(t.type)}>
            {t.label}
          </button>
        ))}
      </div>
      {intro && <p className={styles.intro}>{intro}</p>}
      {tab === 'campaign' ? <CampaignCoupons /> : <StudentCoupons type={tab} />}
    </>
  );
}

// Share a code as a link: /course/<slug>?coupon=CODE fills it in at checkout.
function CampaignCoupons() {
  const couponsQuery = useCoupons('campaign');
  const coursesQuery = useCourses();
  const bundlesQuery = useBundles();
  const seriesQuery = useTestSeriesList();
  const liveSeriesQuery = useLiveSeriesList();
  const materialsQuery = useStudyMaterials();
  const createCoupon = useCreateCoupon();
  const updateCoupon = useUpdateCoupon();
  const deleteCoupon = useDeleteCoupon();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[couponsQuery, coursesQuery, bundlesQuery, seriesQuery, liveSeriesQuery, materialsQuery]}>
      {(coupons, courses, bundles, series, liveSeries, materials) => {
        const products = productsOf(courses, bundles, series, liveSeries, materials);
        return (
          <>
            <p className={styles.intro}>
              Share a code as a link and it&apos;s filled in at checkout: <code className={styles.code}>/course/&lt;course&gt;?coupon=CODE</code>. Uses and
              revenue count paid payments only.
            </p>
            <CrudCollection
              noun="Coupon"
              pageKey="codesPage"
              rows={coupons}
              columns={columnsFor(products)}
              fields={fieldsFor(products)}
              formValues={formValues}
              searchKeys={['code', 'label']}
              filters={[
                STATUS_FILTER,
                USED_FILTER,
                {
                  id: 'course',
                  label: 'Any course',
                  options: [
                    { value: '*', label: 'Works for every course' },
                    ...optionsFrom(
                      products.filter((o) => coupons.some((c) => c.courseIds.includes(o.value))),
                      (o) => o
                    ),
                  ],
                  test: (row, v) => (v === '*' ? !row.courseIds.length : row.courseIds.includes(v)),
                },
                { id: 'kind', label: 'Any discount', options: [{ value: 'percent', label: 'Percent off' }, { value: 'flat', label: 'Rupees off' }], test: (row, v) => row.kind === v },
              ]}
              searchPlaceholder="Search code or where it's given out…"
              emptyLabel="No coupons yet. Add one to give students a discount code."
              onCreate={(values) => createCoupon.mutateAsync(toInput(values, undefined))}
              onUpdate={(id, values) => updateCoupon.mutateAsync({ id, input: toInput(values, coupons.find((c) => c._id === id)) })}
              onDelete={(id) => deleteCoupon.mutateAsync(id)}
              onDeleted={undoDelete}
              deleteText={{
                label: 'Delete',
                title: 'Delete this coupon?',
                message: 'It stops working at once and moves to the Bin for 7 days. Payments that used it keep the code.',
                confirm: 'Delete',
              }}
            />
          </>
        );
      }}
    </QueryState>
  );
}
