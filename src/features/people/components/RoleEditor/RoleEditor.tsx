'use client';

import { useState } from 'react';
import type { StaffRole, StaffRoleInput } from '@/features/people/types';
import cx from '@/shared/lib/cx';
import { ADMIN_PAGES, type Access, type AdminPageKey, type Permissions } from '@/shared/permissions';
import Button from '@/shared/ui/Button';
import Drawer, { DrawerBody, DrawerFooter, DrawerHeader, DrawerTitle } from '@/shared/ui/Drawer';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import styles from './RoleEditor.module.css';

type Level = Access | 'none';
const LEVELS: { value: Level; label: string }[] = [
  { value: 'none', label: 'No access' },
  { value: 'view', label: 'View' },
  { value: 'manage', label: 'Full' },
];

const GROUPS = [...new Set(ADMIN_PAGES.map((p) => p.group))];

interface RoleEditorProps {
  role: StaffRole | null;
  isSaving: boolean;
  onSave: (input: StaffRoleInput) => void;
  onClose: () => void;
}

// A role's name and, for every admin page, No access / View / Full, grouped like the sidebar.
// Staff & roles itself is never grantable: only full admins manage people and roles.
export default function RoleEditor({ role, isSaving, onSave, onClose }: RoleEditorProps) {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [permissions, setPermissions] = useState<Permissions>(role?.permissions ?? {});

  const levelOf = (key: AdminPageKey): Level => permissions[key] ?? 'none';
  const setLevel = (keys: AdminPageKey[], level: Level) =>
    setPermissions((current) => {
      const next = { ...current };
      for (const key of keys) {
        if (level === 'none') delete next[key];
        else next[key] = level;
      }
      return next;
    });
  const granted = Object.keys(permissions).length;

  return (
    <Drawer as="form" size="lg" onClose={onClose} onSubmit={(e) => (e.preventDefault(), onSave({ name: name.trim(), description: description.trim(), permissions }))}>
      <DrawerHeader onClose={onClose}>
        <DrawerTitle>{role ? `Edit role: ${role.name}` : 'New role'}</DrawerTitle>
      </DrawerHeader>
      <DrawerBody className={styles.body}>
        <FormField label="Role name" htmlFor="role-name" hint="e.g. Content editor, Accountant, Test manager">
          <Input id="role-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoFocus />
        </FormField>
        <FormField label="What it's for (optional)" htmlFor="role-description">
          <Input id="role-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
        </FormField>

        <div>
          <p className={styles.heading}>{`Pages (${granted} of ${ADMIN_PAGES.length} open)`}</p>
          <p className={styles.note}>View: can look but not change anything. Full: can add, edit and delete there. Staff & roles is for full admins only.</p>
        </div>
        {GROUPS.map((group) => {
          const pages = ADMIN_PAGES.filter((p) => p.group === group);
          const keys = pages.map((p) => p.key as AdminPageKey);
          return (
            <fieldset key={group} className={styles.group}>
              <legend className={styles.groupTitle}>
                <span>{group}</span>
                <span className={styles.groupAll}>
                  {'Set all: '}
                  {LEVELS.map((l) => (
                    <button key={l.value} type="button" className={styles.setAll} onClick={() => setLevel(keys, l.value)}>
                      {l.label}
                    </button>
                  ))}
                </span>
              </legend>
              {pages.map((page) => (
                <div key={page.key} className={styles.row}>
                  <span className={styles.page}>{page.label}</span>
                  <span className={styles.levels} role="radiogroup" aria-label={page.label}>
                    {LEVELS.map((l) => {
                      const on = levelOf(page.key) === l.value;
                      return (
                        <label key={l.value} className={cx(styles.level, on && styles[`on_${l.value}`])}>
                          <input type="radio" name={`perm-${page.key}`} checked={on} onChange={() => setLevel([page.key], l.value)} />
                          {l.label}
                        </label>
                      );
                    })}
                  </span>
                </div>
              ))}
            </fieldset>
          );
        })}
      </DrawerBody>
      <DrawerFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving || !name.trim()}>
          {isSaving ? 'Saving…' : role ? 'Save role' : 'Create role'}
        </Button>
      </DrawerFooter>
    </Drawer>
  );
}
