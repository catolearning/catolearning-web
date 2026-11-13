'use client';

import { useCreateEducator, useDeleteEducator, useEducators, useUpdateEducator } from '@/features/people/queries/educators';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import { useImageUpload } from '@/features/media';
import type { Educator, EducatorInput } from '@/features/people/types';
import { useUndoDelete } from '@/features/bin';

const fieldsFor = (upload: (file: File) => Promise<string>): FieldSchema[] => [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'imageUrl', label: 'Photo', type: 'image', upload },
  { key: 'bio', label: 'Bio', type: 'textarea' },
];

const COLUMNS: Column<Educator>[] = [
  { key: 'name', label: 'Educator', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.default_avatar} name={row.name} /> },
  { key: 'bio', label: 'Bio', render: (row) => row.bio || '—' },
  { key: 'courses', label: 'Courses', render: (row) => row.courseCount },
];

// No photo is saved as empty; the generic avatar is shown instead.
const toInput = (values: FormValues): EducatorInput => ({
  name: String(values.name),
  imageUrl: values.imageUrl && values.imageUrl !== assets.default_avatar ? String(values.imageUrl) : '',
  bio: String(values.bio ?? ''),
});

export default function EducatorsView() {
  const educatorsQuery = useEducators();
  const createEducator = useCreateEducator();
  const updateEducator = useUpdateEducator();
  const deleteEducator = useDeleteEducator();
  const undoDelete = useUndoDelete();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;

  return (
    <QueryState queries={[educatorsQuery]}>
      {(educators) => (
        <CrudCollection
          noun="Educator"
          rows={educators}
          columns={COLUMNS}
          fields={fieldsFor(upload)}
          searchKeys={['name', 'bio']}
          filters={[
            {
              id: 'courses',
              label: 'All educators',
              options: [
                { value: 'yes', label: 'Teaching a course' },
                { value: 'no', label: 'No courses' },
              ],
              test: (row, v) => (v === 'yes' ? row.courseCount > 0 : row.courseCount === 0),
            },
          ]}
          searchPlaceholder="Search name or bio…"
          emptyLabel="No educators yet."
          onCreate={(values) => createEducator.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateEducator.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteEducator.mutateAsync(id)}
          onDeleted={undoDelete}
          deleteText={{ label: 'Delete', title: 'Delete this educator?', message: 'It moves to the Bin, where you can restore it for 7 days.', confirm: 'Delete' }}
        />
      )}
    </QueryState>
  );
}
