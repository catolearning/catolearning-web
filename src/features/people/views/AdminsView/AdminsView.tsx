'use client';

import { useState } from 'react';
import { useAddAdmin, useAdmins, useRemoveAdmin } from '@/features/people/queries/admins';
import type { Admin } from '@/features/people/types';
import { formatDate } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import PersonCell from '@/shared/data-table/PersonCell';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import RecordDrawer, { type FieldSchema, type FormValues } from '@/shared/data-table/RecordDrawer';
import styles from './AdminsView.module.css';

const FIELDS: FieldSchema[] = [{ key: 'email', label: 'Google account email', type: 'email', required: true }];

const COLUMNS: Column<Admin>[] = [
  {
    key: 'name',
    label: 'Admin',
    render: (row) => (
      <span className={styles.person}>
        <PersonCell imageUrl={row.imageUrl} name={row.name || row.email} />
        {row.isYou && <Badge tone="info">You</Badge>}
      </span>
    ),
  },
  { key: 'email', label: 'Email', render: (row) => row.email },
  {
    key: 'status',
    label: 'Status',
    render: (row) =>
      row.fromServerConfig ? (
        <Badge tone="neutral">Set on the server</Badge>
      ) : row.hasSignedIn ? (
        <Badge tone="success">Active</Badge>
      ) : (
        <Badge tone="warning">Hasn&apos;t signed in yet</Badge>
      ),
  },
  { key: 'joinedAt', label: 'Added', render: (row) => formatDate(row.joinedAt) },
];

const DELETE_TEXT = {
  label: 'Remove admin access',
  title: 'Remove admin access?',
  message: 'They become a student again and lose the admin panel straight away. Their account, courses and payments are kept.',
  confirm: 'Remove',
};

// Who can open the admin panel. Admins in ADMIN_EMAILS on the server can only be removed there, and nobody can remove themselves.
export default function AdminsView() {
  const adminsQuery = useAdmins();
  const addAdmin = useAddAdmin();
  const removeAdmin = useRemoveAdmin();
  const toast = useToast();
  const [adding, setAdding] = useState(false);

  const handleAdd = async (values: FormValues) => {
    const email = String(values.email).trim();
    try {
      await addAdmin.mutateAsync(email);
      toast.success(`${email} is now an admin`);
      setAdding(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't add the admin");
    }
  };

  const handleRemove = async (row: Admin) => {
    try {
      await removeAdmin.mutateAsync(row._id);
      toast.success(`${row.name || row.email} is no longer an admin`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't remove the admin");
    }
  };

  return (
    <div>
      <p className={styles.intro}>
        Admins can manage everything here. Add someone by the email of their Google account: if they already have an account they&apos;re promoted, otherwise
        they become an admin the first time they sign in with that email.
      </p>
      <QueryState queries={[adminsQuery]}>
        {(admins) => (
          <CollectionTable
            columns={COLUMNS}
            rows={admins}
            searchKeys={['name', 'email']}
            filters={[
              {
                id: 'signedIn',
                label: 'All admins',
                options: [
                  { value: 'yes', label: 'Signed in' },
                  { value: 'no', label: 'Not signed in yet' },
                ],
                test: (row, v) => row.hasSignedIn === (v === 'yes'),
              },
            ]}
            searchPlaceholder="Search name or email…"
            onNew={() => setAdding(true)}
            newLabel="Add admin"
            onDelete={handleRemove}
            canDelete={(row) => !row.isYou && !row.fromServerConfig}
            deleteText={DELETE_TEXT}
            emptyLabel="No admins."
          />
        )}
      </QueryState>

      {adding && <RecordDrawer title="Add admin" fields={FIELDS} onSubmit={handleAdd} onClose={() => setAdding(false)} isSaving={addAdmin.isPending} />}
    </div>
  );
}
