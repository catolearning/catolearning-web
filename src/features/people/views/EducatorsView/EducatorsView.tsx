'use client';

import { useCreateEducator, useDeleteEducator, useEducators, useUpdateEducator } from '@/features/people/queries/educators';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { assets } from '@/assets/assets';
import type { Educator, EducatorInput } from '@/features/people/types';

const FIELDS: FieldSchema[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'imageUrl', label: 'Avatar URL', type: 'text' },
  { key: 'bio', label: 'Bio', type: 'textarea' },
];

const COLUMNS: Column<Educator>[] = [
  { key: 'name', label: 'Educator', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.profile_img} name={row.name} /> },
  { key: 'email', label: 'Email' },
  { key: 'courses', label: 'Courses', render: (row) => row.courseCount },
];

// Avatar falls back to the default profile image.
const toInput = (values: FormValues): EducatorInput => ({
  name: String(values.name),
  email: String(values.email),
  imageUrl: String(values.imageUrl || assets.profile_img),
  bio: String(values.bio ?? ''),
});

export default function EducatorsView() {
  const educatorsQuery = useEducators();
  const createEducator = useCreateEducator();
  const updateEducator = useUpdateEducator();
  const deleteEducator = useDeleteEducator();

  return (
    <QueryState queries={[educatorsQuery]}>
      {(educators) => (
        <CrudCollection
          noun="Educator"
          rows={educators}
          columns={COLUMNS}
          fields={FIELDS}
          searchKeys={['name', 'email']}
          emptyLabel="No educators yet."
          onCreate={(values) => createEducator.mutateAsync(toInput(values))}
          onUpdate={(id, values) => updateEducator.mutateAsync({ id, input: toInput(values) })}
          onDelete={(id) => deleteEducator.mutateAsync(id)}
        />
      )}
    </QueryState>
  );
}
