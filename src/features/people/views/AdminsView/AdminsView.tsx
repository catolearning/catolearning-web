'use client';

import { useState } from 'react';
import RoleEditor from '@/features/people/components/RoleEditor';
import {
  useAddAdmin,
  useAdmins,
  useCreateStaffRole,
  useDeleteStaffRole,
  useRemoveAdmin,
  useSetAdminRole,
  useStaffRoles,
  useUpdateStaffRole,
} from '@/features/people/queries/admins';
import type { Admin, StaffRole, StaffRoleInput } from '@/features/people/types';
import { formatDate } from '@/shared/lib/format';
import { ADMIN_PAGES } from '@/shared/permissions';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import QueryState from '@/shared/ui/QueryState';
import Select from '@/shared/ui/Select';
import { useToast } from '@/shared/ui/Toast';
import PersonCell from '@/shared/data-table/PersonCell';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import RecordDrawer, { type FieldSchema, type FormValues } from '@/shared/data-table/RecordDrawer';
import styles from './AdminsView.module.css';
import EnrollmentEmails from '@/features/people/components/EnrollmentEmails';

const FULL = 'full';

const DELETE_TEXT = {
  label: 'Remove access',
  title: 'Remove their access to the admin panel?',
  message: 'They become a student again and lose the admin panel straight away. Their account, courses and payments are kept.',
  confirm: 'Remove',
};

/** "Courses, Bundles (view) +3 more": what a role opens, briefly. */
function summary(role: StaffRole) {
  const open = ADMIN_PAGES.filter((p) => role.permissions[p.key]).map((p) => `${p.label}${role.permissions[p.key] === 'view' ? ' (view)' : ''}`);
  if (!open.length) return 'No pages yet';
  return open.length > 4 ? `${open.slice(0, 4).join(', ')} +${open.length - 4} more` : open.join(', ');
}

// One person's access: full admin or a role. Not for yourself (so the last full admin can't lock
// themselves out) or for ADMIN_EMAILS admins (always full).
function AccessCell({ row, roles }: { row: Admin; roles: StaffRole[] }) {
  const setRole = useSetAdminRole();
  const toast = useToast();
  if (row.fromServerConfig || row.isYou) return <Badge tone="success">Full admin</Badge>;
  return (
    <Select
      aria-label={`Access for ${row.name || row.email}`}
      value={row.staffRole?._id ?? FULL}
      disabled={setRole.isPending}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        const staffRoleId = e.target.value === FULL ? null : e.target.value;
        setRole.mutate(
          { id: row._id, staffRoleId },
          {
            onSuccess: () => toast.success(staffRoleId ? `${row.name || row.email} now has the ${roles.find((r) => r._id === staffRoleId)?.name} role` : `${row.name || row.email} is now a full admin`),
            onError: (error) => toast.error(error.message),
          }
        );
      }}
    >
      <option value={FULL}>Full admin</option>
      {roles.map((r) => (
        <option key={r._id} value={r._id}>
          {r.name}
        </option>
      ))}
    </Select>
  );
}

// Who can open the admin panel, and what each staff role may use. Full admins see everything and
// manage this page; staff see only their role's pages (the server enforces it on every request).
export default function AdminsView() {
  const adminsQuery = useAdmins();
  const rolesQuery = useStaffRoles();
  const addAdmin = useAddAdmin();
  const removeAdmin = useRemoveAdmin();
  const createRole = useCreateStaffRole();
  const updateRole = useUpdateStaffRole();
  const deleteRole = useDeleteStaffRole();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [editingRole, setEditingRole] = useState<StaffRole | 'new' | null>(null);
  const [deletingRole, setDeletingRole] = useState<StaffRole | null>(null);

  const handleAdd = async (values: FormValues) => {
    const email = String(values.email).trim();
    const staffRoleId = values.access && values.access !== FULL ? String(values.access) : null;
    try {
      await addAdmin.mutateAsync({ email, staffRoleId });
      toast.success(`${email} can now open the admin panel`);
      setAdding(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't add them");
    }
  };

  const handleRemove = async (row: Admin) => {
    try {
      await removeAdmin.mutateAsync(row._id);
      toast.success(`${row.name || row.email} no longer has admin access`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't remove their access");
    }
  };

  const saveRole = (input: StaffRoleInput) => {
    const done = { onSuccess: () => (toast.success(`Role “${input.name}” saved`), setEditingRole(null)), onError: (e: Error) => toast.error(e.message) };
    if (editingRole && editingRole !== 'new') updateRole.mutate({ id: editingRole._id, input }, done);
    else createRole.mutate(input, done);
  };

  return (
    <QueryState queries={[adminsQuery, rolesQuery]}>
      {(admins, roles) => {
        const columns: Column<Admin>[] = [
          {
            key: 'name',
            label: 'Person',
            render: (row) => (
              <span className={styles.person}>
                <PersonCell imageUrl={row.imageUrl} name={row.name || row.email} />
                {row.isYou && <Badge tone="info">You</Badge>}
              </span>
            ),
          },
          { key: 'email', label: 'Email', render: (row) => row.email },
          { key: 'access', label: 'Access', render: (row) => <AccessCell row={row} roles={roles} /> },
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
        const addFields: FieldSchema[] = [
          { key: 'email', label: 'Google account email', type: 'email', required: true },
          {
            key: 'access',
            label: 'Access',
            type: 'select',
            required: true,
            options: [{ value: FULL, label: 'Full admin (everything)' }, ...roles.map((r) => ({ value: r._id, label: r.name }))],
          },
        ];
        return (
          <div className={styles.page}>
            <section aria-labelledby="people">
              <h2 id="people" className={styles.sectionTitle}>
                People with access
              </h2>
              <p className={styles.intro}>
                Add someone by the email of their Google account. A full admin can use everything; give staff a role to limit them to its pages. People in
                ADMIN_EMAILS on the server are always full admins, and nobody can change their own access.
              </p>
              <CollectionTable
                columns={columns}
                rows={admins}
                searchKeys={['name', 'email']}
                searchText={(row) => row.staffRole?.name ?? 'Full admin'}
                filters={[
                  {
                    id: 'access',
                    label: 'Any access',
                    options: [{ value: FULL, label: 'Full admins' }, ...roles.map((r) => ({ value: r._id, label: r.name }))],
                    test: (row, v) => (v === FULL ? !row.staffRole : row.staffRole?._id === v),
                  },
                ]}
                searchPlaceholder="Search name, email or role…"
                onNew={() => setAdding(true)}
                newLabel="Add person"
                onDelete={handleRemove}
                canDelete={(row) => !row.isYou && !row.fromServerConfig}
                deleteText={DELETE_TEXT}
                emptyLabel="No admins."
              />
            </section>

            <section aria-labelledby="roles">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="roles" className={styles.sectionTitle}>
                    Roles
                  </h2>
                  <p className={styles.intro}>A role opens some admin pages, each to view only or in full. Changes apply to its people straight away.</p>
                </div>
                <Button onClick={() => setEditingRole('new')}>New role</Button>
              </div>
              {roles.length ? (
                <ul className={styles.roles}>
                  {roles.map((role) => (
                    <li key={role._id} className={styles.role}>
                      <div className={styles.roleMain}>
                        <span className={styles.roleName}>{role.name}</span>
                        {role.description && <span className={styles.secondary}>{role.description}</span>}
                        <span className={styles.secondary}>{summary(role)}</span>
                      </div>
                      <Badge tone="neutral">{`${role.memberCount} ${role.memberCount === 1 ? 'person' : 'people'}`}</Badge>
                      <div className={styles.roleActions}>
                        <Button size="sm" variant="secondary" onClick={() => setEditingRole(role)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeletingRole(role)}>
                          Delete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.empty}>No roles yet. Create one, e.g. “Content editor” with Courses, Video Library and Mock Tests.</p>
              )}
            </section>

            <EnrollmentEmails />

            {adding && (
              <RecordDrawer
                title="Give someone access"
                fields={addFields}
                initialValues={{ access: FULL }}
                onSubmit={handleAdd}
                onClose={() => setAdding(false)}
                isSaving={addAdmin.isPending}
              />
            )}
            {editingRole && (
              <RoleEditor
                role={editingRole === 'new' ? null : editingRole}
                isSaving={createRole.isPending || updateRole.isPending}
                onSave={saveRole}
                onClose={() => setEditingRole(null)}
              />
            )}
            {deletingRole && (
              <ConfirmDialog
                title={`Delete the role “${deletingRole.name}”?`}
                message={deletingRole.memberCount ? 'People still have this role. Give them another role first.' : 'This can’t be undone.'}
                confirmLabel="Delete"
                onCancel={() => setDeletingRole(null)}
                onConfirm={() =>
                  deleteRole.mutate(deletingRole._id, {
                    onSuccess: () => (toast.success('Role deleted'), setDeletingRole(null)),
                    onError: (e) => (toast.error(e.message), setDeletingRole(null)),
                  })
                }
              />
            )}
          </div>
        );
      }}
    </QueryState>
  );
}
