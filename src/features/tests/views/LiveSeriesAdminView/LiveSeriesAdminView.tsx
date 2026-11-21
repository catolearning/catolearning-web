'use client';

import Link from 'next/link';
import { useUndoDelete } from '@/features/bin';
import { useCourses, type ListedCourse } from '@/features/courses';
import { useImageUpload } from '@/features/media';
import { liveStateOf } from '@/features/tests/lib/live';
import { seriesPrice } from '@/features/tests/lib/series';
import { useCreateLiveSeries, useDeleteLiveSeries, useSaveLiveSeriesOrder, useLiveSeriesList, useUpdateLiveSeries } from '@/features/tests/queries/mockTests';
import OrderButton from '@/shared/data-table/OrderButton';
import type { LiveSeries, LiveSeriesInput } from '@/features/tests/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatCurrency } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './LiveSeriesAdminView.module.css';

/** The next live test still to end, if any. */
const nextLive = (row: LiveSeries) => row.lives.find((l) => liveStateOf(l, Date.now()) !== 'ended');

const COLUMNS: Column<LiveSeries>[] = [
  {
    key: 'title',
    label: 'Live test series',
    render: (row) => (
      <span className={styles.stack}>
        <Link href={`/mock-tests/live-series/${row.slug}`} className={styles.link} target="_blank">
          {row.title}
        </Link>
        <span className={styles.secondary}>{row.exam || 'No exam set'}</span>
      </span>
    ),
  },
  {
    key: 'lives',
    label: 'Live tests',
    render: (row) => {
      const next = nextLive(row);
      const done = row.lives.filter((l) => liveStateOf(l, Date.now()) === 'ended').length;
      return (
        <span className={styles.stack}>
          <span>{row.lives.length ? `${done} of ${row.lives.length} held` : 'None scheduled'}</span>
          {next && <span className={styles.secondary}>{`Next: ${new Date(next.startsAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}</span>}
        </span>
      );
    },
  },
  {
    key: 'price',
    label: 'Price',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.nowrap}>{row.price === 0 ? 'Free' : formatCurrency(seriesPrice(row))}</span>
        {row.discount > 0 && <span className={styles.secondary}>{`${formatCurrency(row.price)} less ${row.discount}%`}</span>}
      </span>
    ),
  },
  { key: 'buyers', label: 'Buyers', render: (row) => (row.price === 0 ? '—' : (row.buyerCount ?? 0)) },
  { key: 'isPublished', label: 'Status', render: (row) => <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge> },
];

const fieldsFor = (courses: ListedCourse[], upload: (file: File) => Promise<string>): FieldSchema[] => [
  { key: 'title', label: 'Title (e.g. "UGC NET Economics – Live Test Series 2026")', type: 'text', required: true },
  { key: 'exam', label: 'Exam (groups it on the mock tests page, e.g. "UGC NET Economics")', type: 'text' },
  { key: 'price', label: 'Price in ₹ (0: free for every signed-in student, papers included)', type: 'number', required: true },
  { key: 'discount', label: 'Discount %', type: 'number' },
  { key: 'description', label: 'Description (what it covers, how often the live tests are; a blank line starts a new paragraph)', type: 'textarea' },
  { key: 'thumbnail', label: 'Thumbnail (16:9, 1280×720)', type: 'image', upload, crop: { aspect: 16 / 9, width: 1280 } },
  {
    key: 'courseIds',
    label: 'Included with these courses (their students get the live series)',
    type: 'checklist',
    options: courses.map((c) => ({ value: c._id, label: `${c.courseTitle}${c.isPublished ? '' : ' (draft)'}` })),
  },
  { key: 'slug', label: 'URL (/mock-tests/live-series/…; empty: from the title)', type: 'text' },
  { key: 'isPublished', label: 'Published (on sale; needs a published live test in it)', type: 'toggle' },
];

// The description is stored as sanitized HTML; the form edits it as plain paragraphs.
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
const toText = (html: string) =>
  html
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/p>\s*/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();

const formValues = (row: LiveSeries | null): Partial<FormValues> =>
  row
    ? {
        title: row.title,
        exam: row.exam,
        price: row.price,
        discount: row.discount,
        description: toText(row.description),
        thumbnail: row.thumbnail,
        courseIds: row.courseIds.join(','),
        slug: row.slug,
        isPublished: row.isPublished,
      }
    : { exam: '', discount: 0, description: '', thumbnail: '', courseIds: '', slug: '', isPublished: false };

const toInput = (values: FormValues): LiveSeriesInput => ({
  title: String(values.title ?? ''),
  exam: String(values.exam ?? ''),
  price: Number(values.price),
  discount: Math.min(100, Math.max(0, Number(values.discount) || 0)),
  description: toHtml(String(values.description ?? '')),
  thumbnail: String(values.thumbnail ?? ''),
  courseIds: String(values.courseIds ?? '').split(',').filter(Boolean),
  isPublished: Boolean(values.isPublished),
  ...(String(values.slug ?? '').trim() && { slug: String(values.slug).trim() }),
});

// Admin list of live test series: a product of its own, made of live tests held at set times
// (scheduled on the Live Mock Tests page).
export default function LiveSeriesAdminView() {
  const seriesQuery = useLiveSeriesList();
  const coursesQuery = useCourses();
  const createSeries = useCreateLiveSeries();
  const updateSeries = useUpdateLiveSeries();
  const deleteSeries = useDeleteLiveSeries();
  const saveOrder = useSaveLiveSeriesOrder();
  const undoDelete = useUndoDelete();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;

  return (
    <QueryState queries={[seriesQuery, coursesQuery]}>
      {(series, courses) => (
        <>
          <p className={styles.intro}>
            A live test series is sold on its own, like a test series, but it&apos;s made of live tests held at set times (e.g. every Sunday at 10 am). Add one
            here, then schedule its live tests on{' '}
            <Link href="/admin/live-tests" className={styles.link}>
              Live Mock Tests
            </Link>
            . Its buyers (and students of the courses you include it with) join the live tests that aren&apos;t free, get an overall rank across them, and can
            retake each paper as practice once it has ended.
          </p>
          <CrudCollection
            noun="Live test series"
            rows={series}
            actions={
              <OrderButton
                noun="live test series"
                hint="This is the order of the live test series on the Mock tests page."
                items={series.map((s) => ({ id: s._id, title: s.title, imageUrl: s.thumbnail || undefined, note: [s.isPublished ? 'Published' : 'Draft', s.exam].filter(Boolean).join(' · ') }))}
                onSave={(ids) => saveOrder.mutateAsync(ids)}
              />
            }
            columns={COLUMNS}
            fields={fieldsFor(courses, upload)}
            formValues={formValues}
            searchKeys={['title', 'slug', 'exam']}
            searchText={(row) => row.lives.map((l) => `${l.title} ${l.test.title}`).join(' ')}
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
                id: 'exam',
                label: 'Any exam',
                options: optionsFrom(
                  series.filter((s) => s.exam),
                  (s) => ({ value: s.exam, label: s.exam })
                ),
                test: (row, v) => row.exam === v,
              },
            ]}
            searchPlaceholder="Search live series or their live tests…"
            emptyLabel="No live test series yet. Add one, then schedule its live tests on Live Mock Tests."
            onCreate={(values) => createSeries.mutateAsync(toInput(values))}
            onUpdate={(id, values) => updateSeries.mutateAsync({ id, input: toInput(values) })}
            onDelete={(id) => deleteSeries.mutateAsync(id)}
            onDeleted={undoDelete}
            deleteText={{
              label: 'Delete',
              title: 'Delete this live test series?',
              message:
                'It goes to the Bin for 7 days. Its live tests stay as one-offs (still scheduled) until it’s restored, and its buyers keep their payment records.',
              confirm: 'Delete',
            }}
          />
        </>
      )}
    </QueryState>
  );
}
