'use client';

import Link from 'next/link';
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

// What an educator may do in the Video and File Libraries from their panel. Which collections they see
// is set per collection, in its ⚙ settings in the Video or File Library.
const ABILITY_FIELDS: FieldSchema[] = [
  { key: 'canCreateCollections', label: 'Library: can create collections', type: 'toggle' },
  { key: 'canUpload', label: 'Library: can upload (to their collections, and shared ones marked “Use and upload”)', type: 'toggle' },
  { key: 'canEditOwnUploads', label: 'Library: can rename and delete their own uploads', type: 'toggle' },
  { key: 'uploadsNeedApproval', label: 'Library: uploads need an admin’s approval before anyone can use them', type: 'toggle' },
];

const fieldsFor = (upload: (file: File) => Promise<string>): FieldSchema[] => [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'imageUrl', label: 'Photo', type: 'image', upload },
  { key: 'bio', label: 'Bio', type: 'textarea' },
  // Their Google account; they then sign in to the educator panel as this profile. Empty: no sign-in.
  { key: 'signInEmail', label: 'Sign-in email (their Google account, for the educator panel; leave empty for none)', type: 'email' },
  ...ABILITY_FIELDS,
];

// What their switches allow, in a few words, for the list.
function librarySummary(row: Educator) {
  const a = row.abilities;
  if (!a.canUpload && !a.canCreateCollections) return 'Use only';
  return [a.canCreateCollections && 'creates collections', a.canUpload && (a.uploadsNeedApproval ? 'uploads (approved first)' : 'uploads')].filter(Boolean).join(', ');
}

const COLUMNS: Column<Educator>[] = [
  { key: 'name', label: 'Educator', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.default_avatar} name={row.name} /> },
  { key: 'bio', label: 'Bio', render: (row) => row.bio || '—' },
  { key: 'courses', label: 'Courses', render: (row) => row.courseCount },
  { key: 'library', label: 'Library', render: librarySummary },
  {
    key: 'account',
    label: 'Panel sign-in',
    render: (row) => (row.account ? `${row.account.email}${row.account.hasSignedIn ? '' : ' (not signed in yet)'}` : 'None'),
  },
  // Their panel as they see it, read only (links in a row don't open the edit drawer).
  { key: 'panel', label: 'Panel', render: (row) => <Link href={`/admin/educators/${row._id}`}>View panel</Link> },
];

// No photo is saved as empty; the generic avatar is shown instead.
const toInput = (values: FormValues): EducatorInput => ({
  name: String(values.name),
  imageUrl: values.imageUrl && values.imageUrl !== assets.default_avatar ? String(values.imageUrl) : '',
  bio: String(values.bio ?? ''),
  signInEmail: String(values.signInEmail ?? '').trim().toLowerCase(),
  abilities: {
    canCreateCollections: Boolean(values.canCreateCollections),
    canUpload: Boolean(values.canUpload),
    canEditOwnUploads: Boolean(values.canEditOwnUploads),
    uploadsNeedApproval: Boolean(values.uploadsNeedApproval),
  },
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
          searchText={(row) => row.account?.email ?? ''}
          formValues={(row) =>
            row
              ? { name: row.name, imageUrl: row.imageUrl, bio: row.bio ?? '', signInEmail: row.account?.email ?? '', ...row.abilities }
              : // A new educator starts able to use what's shared with them; uploads wait for approval.
                { canCreateCollections: false, canUpload: false, canEditOwnUploads: true, uploadsNeedApproval: true }
          }
          filters={[
            {
              id: 'signin',
              label: 'Any sign-in',
              options: [
                { value: 'yes', label: 'Can sign in' },
                { value: 'no', label: 'No sign-in' },
              ],
              test: (row, v) => (v === 'yes' ? Boolean(row.account) : !row.account),
            },
            {
              id: 'library',
              label: 'Any library access',
              options: [
                { value: 'upload', label: 'Can upload' },
                { value: 'approval', label: 'Uploads need approval' },
                { value: 'trusted', label: 'Uploads skip approval' },
              ],
              test: (row, v) => (v === 'upload' ? row.abilities.canUpload : v === 'approval' ? row.abilities.uploadsNeedApproval : !row.abilities.uploadsNeedApproval),
            },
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
