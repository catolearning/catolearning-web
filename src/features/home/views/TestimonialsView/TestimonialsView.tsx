'use client';

import { useCreateTestimonial, useDeleteTestimonial, useTestimonials, useUpdateTestimonial } from '@/features/home/queries/testimonials';
import { useImageUpload } from '@/features/media';
import type { Testimonial, TestimonialInput } from '@/features/home/types';
import QueryState from '@/shared/ui/QueryState';
import StarRating from '@/shared/ui/StarRating';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import styles from './TestimonialsView.module.css';
import { useUndoDelete } from '@/features/bin';

const RATING_OPTIONS = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? '' : 's'}` }));

const fieldsFor = (upload: (file: File) => Promise<string>): FieldSchema[] => [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'role', label: 'Role (e.g. "UGC NET 2025, JRF")', type: 'text' },
  { key: 'image', label: 'Photo', type: 'image', upload },
  { key: 'rating', label: 'Rating', type: 'select', required: true, options: RATING_OPTIONS },
  { key: 'feedback', label: 'Feedback', type: 'textarea', required: true },
  // A text field because number fields start at 0, which would put every new one first.
  { key: 'position', label: 'Display order (lower shows first; blank puts it last)', type: 'text' },
];

const COLUMNS: Column<Testimonial>[] = [
  { key: 'name', label: 'Student', render: (row) => <PersonCell imageUrl={row.image} name={row.name} /> },
  { key: 'role', label: 'Role', render: (row) => row.role || '—' },
  { key: 'rating', label: 'Rating', render: (row) => <StarRating rating={row.rating} size="sm" /> },
  { key: 'feedback', label: 'Feedback', render: (row) => <span className={styles.feedback}>{row.feedback}</span> },
  { key: 'position', label: 'Order', render: (row) => row.position },
];

const toInput = (values: FormValues): TestimonialInput => ({
  name: String(values.name),
  role: String(values.role ?? ''),
  image: String(values.image ?? ''),
  rating: Number(values.rating || 5),
  feedback: String(values.feedback),
  ...(String(values.position ?? '').trim() === '' ? {} : { position: Number(values.position) }),
});

// Admin list of the landing page's testimonials. The section hides itself when there are none.
export default function TestimonialsView() {
  const testimonialsQuery = useTestimonials();
  const createTestimonial = useCreateTestimonial();
  const updateTestimonial = useUpdateTestimonial();
  const deleteTestimonial = useDeleteTestimonial();
  const undoDelete = useUndoDelete();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;

  return (
    <QueryState queries={[testimonialsQuery]}>
      {(testimonials) => (
        <CrudCollection
          noun="Testimonial"
          rows={testimonials}
          columns={COLUMNS}
          fields={fieldsFor(upload)}
          searchKeys={['name', 'role', 'feedback']}
          filters={[
            {
              id: 'rating',
              label: 'Any rating',
              options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? '' : 's'}` })),
              test: (row, v) => Math.round(row.rating) === Number(v),
            },
          ]}
          searchPlaceholder="Search name, role or feedback…"
          emptyLabel="No testimonials yet. Add one and it appears on the home page."
          onCreate={(values) => createTestimonial.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateTestimonial.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteTestimonial.mutateAsync(id)}
          onDeleted={undoDelete}
          deleteText={{ label: 'Delete', title: 'Delete this testimonial?', message: 'It moves to the Bin, where you can restore it for 7 days.', confirm: 'Delete' }}
        />
      )}
    </QueryState>
  );
}
