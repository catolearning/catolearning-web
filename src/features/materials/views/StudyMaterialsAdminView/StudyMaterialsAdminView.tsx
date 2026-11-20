'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUndoDelete } from '@/features/bin';
import DuplicateMaterialButton from '@/features/materials/components/DuplicateMaterialButton';
import { materialItems, materialPrice } from '@/features/materials/lib/materials';
import {
  useCreateStudyMaterial,
  useDeleteStudyMaterial,
  useSaveStudyMaterialOrder,
  useStudyMaterials,
  useUpdateStudyMaterial,
} from '@/features/materials/queries/materials';
import type { StudyMaterial, StudyMaterialInput } from '@/features/materials/types';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import OrderButton from '@/shared/data-table/OrderButton';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { formatCurrency } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import styles from './StudyMaterialsAdminView.module.css';

const PATH = '/admin/study-materials';

const COLUMNS: Column<StudyMaterial>[] = [
  {
    key: 'title',
    label: 'Study material',
    render: (row) => (
      <span className={styles.stack}>
        <Link href={`${PATH}/${row._id}`} className={styles.link}>
          {row.title}
        </Link>
        <span className={styles.secondary}>{row.content.map((m) => m.title).join(' · ') || 'No modules yet'}</span>
      </span>
    ),
  },
  { key: 'exam', label: 'Exam', render: (row) => row.exam || '—' },
  {
    key: 'documents',
    label: 'PDFs',
    render: (row) => {
      const items = materialItems(row.content);
      const free = items.filter((i) => i.isPreviewFree).length;
      return `${items.length}${free ? ` (${free} free)` : ''}`;
    },
  },
  {
    key: 'price',
    label: 'Price',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.nowrap}>{formatCurrency(materialPrice(row))}</span>
        {row.discount > 0 && <span className={styles.secondary}>{`${formatCurrency(row.price)} less ${row.discount}%`}</span>}
      </span>
    ),
  },
  { key: 'isPublished', label: 'Status', render: (row) => <Badge tone={row.isPublished ? 'success' : 'neutral'}>{row.isPublished ? 'Published' : 'Draft'}</Badge> },
  { key: 'duplicate', label: 'Copy', render: (row) => <DuplicateMaterialButton materialId={row._id} /> },
];

// The quick fields; modules, PDFs, thumbnail and description are in the editor.
const FIELDS: FieldSchema[] = [
  { key: 'title', label: 'Title (e.g. "UGC NET Economics – Complete Notes")', type: 'text', required: true },
  { key: 'exam', label: 'Exam (groups it on the study materials page, e.g. "UGC NET Economics")', type: 'text' },
  { key: 'price', label: 'Price in ₹', type: 'number', required: true },
];

const formValues = (m: StudyMaterial | null): Partial<FormValues> => (m ? { title: m.title, exam: m.exam, price: m.price } : { exam: '' });
const toInput = (values: FormValues): StudyMaterialInput => ({ title: String(values.title ?? ''), exam: String(values.exam ?? ''), price: Number(values.price) });

// Admin list of study materials: PDF notes sold as their own product. A new one opens in its editor.
export default function StudyMaterialsAdminView() {
  const router = useRouter();
  const materialsQuery = useStudyMaterials();
  const createMaterial = useCreateStudyMaterial();
  const updateMaterial = useUpdateStudyMaterial();
  const deleteMaterial = useDeleteStudyMaterial();
  const saveOrder = useSaveStudyMaterialOrder();
  const undoDelete = useUndoDelete();

  return (
    <QueryState queries={[materialsQuery]}>
      {(materials) => (
        <>
          <p className={styles.intro}>
            Sell notes and slides like a course: modules such as Unit 1 – Microeconomics, split into submodules of PDFs from the File Library. Buyers (and students of
            the courses you include it with) read them on the site only, with no download or print and their name over the pages. PDFs you mark as free
            previews are open to anyone signed in.
          </p>
          <CrudCollection
            noun="Study material"
            rows={materials}
            actions={
              <OrderButton
                noun="study materials"
                hint="This is the order on the Study materials page (within each exam) and on the home page."
                items={materials.map((m) => ({
                  id: m._id,
                  title: m.title,
                  imageUrl: m.thumbnail || undefined,
                  note: [m.isPublished ? 'Published' : 'Draft', m.exam].filter(Boolean).join(' · '),
                }))}
                onSave={(ids) => saveOrder.mutateAsync(ids)}
              />
            }
            columns={COLUMNS}
            fields={FIELDS}
            formValues={formValues}
            searchKeys={['title', 'slug', 'exam']}
            searchText={(row) => row.content.flatMap((m) => [m.title, ...m.submodules.flatMap((s) => [s.title, ...s.items.map((i) => i.title ?? '')])]).join(' ')}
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
                  materials.filter((m) => m.exam),
                  (m) => ({ value: m.exam, label: m.exam })
                ),
                test: (row, v) => row.exam === v,
              },
            ]}
            searchPlaceholder="Search study material, module or PDF…"
            emptyLabel="No study materials yet. Add one, then build its modules in the editor."
            onCreate={async (values) => {
              const created = await createMaterial.mutateAsync(toInput(values));
              router.push(`${PATH}/${created._id}`);
            }}
            onUpdate={(id, values) => updateMaterial.mutateAsync({ id, input: toInput(values) })}
            onDelete={(id) => deleteMaterial.mutateAsync(id)}
            onDeleted={undoDelete}
            deleteText={{
              label: 'Delete',
              title: 'Delete this study material?',
              message: 'It goes to the Bin for 7 days. Its buyers lose access until it’s restored, and keep their payment records. Its PDFs stay in the File Library.',
              confirm: 'Delete',
            }}
          />
        </>
      )}
    </QueryState>
  );
}
