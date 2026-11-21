'use client';

import Link from 'next/link';
import { useUndoDelete } from '@/features/bin';
import { useBundles, useCreateBundle, useDeleteBundle, useUpdateBundle } from '@/features/courses/queries/bundles';
import { useCourses } from '@/features/courses/queries/courses';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import type { Bundle, BundleInput, ListedCourse } from '@/features/courses/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatCurrency } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './BundlesAdminView.module.css';

const saving = (b: Pick<Bundle, 'price' | 'separatePrice'>) => (b.separatePrice > b.price ? Math.round((1 - b.price / b.separatePrice) * 100) : 0);

const columnsFor = (courses: ListedCourse[]): Column<Bundle>[] => {
  const titles = new Map(courses.map((c) => [c._id, c.courseTitle]));
  return [
    {
      key: 'title',
      label: 'Bundle',
      render: (row) => (
        <span className={styles.stack}>
          {row.isPublished ? (
            <Link href={`/bundles/${row.slug}`} className={styles.link} target="_blank">
              {row.title}
            </Link>
          ) : (
            <span>{row.title}</span>
          )}
          <span className={styles.secondary}>{row.courseIds.map((id) => titles.get(id) ?? 'Deleted course').join(' + ')}</span>
        </span>
      ),
    },
    {
      key: 'price',
      label: 'Price',
      render: (row) => (
        <span className={styles.stack}>
          <span className={styles.nowrap}>{formatCurrency(row.price)}</span>
          <span className={styles.secondary}>
            {row.separatePrice > row.price ? `${formatCurrency(row.separatePrice)} separately · ${saving(row)}% off` : `${formatCurrency(row.separatePrice)} separately`}
          </span>
        </span>
      ),
    },
    { key: 'isPublished', label: 'Status', render: (row) => <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge> },
  ];
};

const fieldsFor = (courses: ListedCourse[]): FieldSchema[] => [
  { key: 'title', label: 'Title (e.g. "UGC NET Economics: Paper 1 + Paper 2")', type: 'text', required: true },
  { key: 'slug', label: 'URL: /bundles/… (blank: made from the title)', type: 'text' },
  {
    key: 'courseIds',
    label: 'Courses, in the order you tick them (only published courses can be sold)',
    type: 'checklist',
    options: courses.map((c) => ({
      value: c._id,
      label: `${c.courseTitle} · ${formatCurrency(discountedPrice(c))}${c.isPublished ? '' : c.isComingSoon ? ' (coming soon)' : ' (draft)'}`,
    })),
  },
  { key: 'price', label: 'Bundle price in ₹ (the page shows the saving against the courses’ own prices)', type: 'number', required: true },
  { key: 'description', label: 'Description (who it’s for, what it covers)', type: 'textarea' },
  { key: 'isPublished', label: 'Published', type: 'toggle' },
];

const formValues = (b: Bundle | null): Partial<FormValues> =>
  b
    ? { title: b.title, slug: b.slug, courseIds: b.courseIds.join(','), price: b.price, description: b.description, isPublished: b.isPublished }
    : { slug: '', courseIds: '', description: '', isPublished: false };

function toInput(values: FormValues): BundleInput {
  const slug = String(values.slug ?? '').trim();
  return {
    title: String(values.title ?? ''),
    ...(slug && { slug }),
    courseIds: String(values.courseIds ?? '').split(',').filter(Boolean),
    price: Number(values.price),
    description: String(values.description ?? ''),
    isPublished: Boolean(values.isPublished),
  };
}

// Admin list of bundles: several courses sold together at one price. A
// student who already owns some of the courses pays less (their share comes off).
export default function BundlesAdminView() {
  const bundlesQuery = useBundles();
  const coursesQuery = useCourses();
  const createBundle = useCreateBundle();
  const updateBundle = useUpdateBundle();
  const deleteBundle = useDeleteBundle();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[bundlesQuery, coursesQuery]}>
      {(bundles, courses) => (
        <>
          <p className={styles.intro}>
            Sell several courses together for less than they cost separately. Buying a bundle enrolls the student in each course. Students who already own some of
            the courses pay less: those courses&apos; share of the price comes off.
          </p>
          <CrudCollection
            noun="Bundle"
            rows={bundles}
            columns={columnsFor(courses)}
            fields={fieldsFor(courses)}
            formValues={formValues}
            searchKeys={['title', 'slug']}
            searchText={(row) => row.courses.map((c) => c.courseTitle).join(' ')}
            filters={[
              {
                id: 'status',
                label: 'Published or draft',
                options: [
                  { value: 'published', label: 'Published' },
                  { value: 'draft', label: 'Draft' },
                ],
                test: (row, v) => row.isPublished === (v === 'published'),
              },
              {
                id: 'course',
                label: 'Any course',
                options: optionsFrom(bundles.flatMap((b) => b.courses), (c) => ({ value: c._id, label: c.courseTitle })),
                test: (row, v) => row.courseIds.includes(v),
              },
            ]}
            searchPlaceholder="Search bundle or course…"
            emptyLabel="No bundles yet. Add one to sell two or more courses together."
            onCreate={(values) => createBundle.mutateAsync(toInput(values))}
            onUpdate={(id, values) => updateBundle.mutateAsync({ id, input: toInput(values) })}
            onDelete={(id) => deleteBundle.mutateAsync(id)}
            onDeleted={undoDelete}
            deleteText={{
              label: 'Delete',
              title: 'Delete this bundle?',
              message: 'It goes to the Bin for 7 days. Students who bought it keep their courses.',
              confirm: 'Delete',
            }}
          />
        </>
      )}
    </QueryState>
  );
}
