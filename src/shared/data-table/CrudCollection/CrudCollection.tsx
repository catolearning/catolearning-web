'use client';

import { useState } from 'react';
import { useToast } from '@/shared/ui/Toast';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import type { ComponentProps, ReactNode } from 'react';
import RecordDrawer, { type FieldSchema, type FormValues } from '../RecordDrawer';

interface CrudCollectionProps<T extends { _id: string }> {
  /** Singular label ("Student") for titles, buttons and toasts. */
  noun: string;
  rows: T[];
  columns: Column<T>[];
  fields: FieldSchema[];
  searchKeys?: (keyof T & string)[];
  searchText?: ComponentProps<typeof CollectionTable<T>>['searchText'];
  filters?: ComponentProps<typeof CollectionTable<T>>['filters'];
  searchPlaceholder?: string;
  emptyLabel: string;
  onCreate: (values: FormValues) => Promise<unknown>;
  onUpdate: (id: string, values: FormValues) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  /** Called with the delete's response instead of the plain "removed" toast (e.g. to offer Undo). */
  onDeleted?: (result: unknown) => void;
  /** Delete button and confirmation wording, fixed or per row (see CollectionTable). */
  deleteText?: ComponentProps<typeof CollectionTable<T>>['deleteText'];
  /** The form's starting values for a record, or for a new one (null), when they differ from the row (defaults, dates). */
  formValues?: (record: T | null) => Partial<FormValues>;
  /** Override any of the { created, updated, removed } toasts. */
  messages?: Partial<Record<'created' | 'updated' | 'removed', string>>;
  /** Plural for "Showing 1–50 of 1,240 students" (default: the noun with an s). */
  pluralNoun?: string;
  /** The address key for its page, when lists on one page should keep separate pages. */
  pageKey?: string;
  /** More buttons beside New (see CollectionTable). */
  actions?: ReactNode;
  /** A list the server pages through (see CollectionTable). */
  remote?: ComponentProps<typeof CollectionTable<T>>['remote'];
}

// A full admin CRUD screen for one collection: searchable table plus a
// create/edit drawer driven by a `fields` schema, with delete confirm and
// success/failure toasts. The view supplies the mutations, so this never
// knows where records are stored.
export default function CrudCollection<T extends { _id: string }>({
  noun,
  rows,
  columns,
  fields,
  searchKeys,
  searchText,
  filters,
  searchPlaceholder,
  emptyLabel,
  onCreate,
  onUpdate,
  onDelete,
  deleteText,
  onDeleted,
  formValues,
  messages = {},
  pluralNoun,
  pageKey,
  actions,
  remote,
}: CrudCollectionProps<T>) {
  const toast = useToast();
  const [editing, setEditing] = useState<T | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const toasts = {
    created: `${noun} added`,
    updated: `${noun} updated`,
    removed: `${noun} removed`,
    ...messages,
  };

  const openDrawer = (record: T | null) => {
    setEditing(record);
    setSaveError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (values: FormValues) => {
    setIsSaving(true);
    setSaveError(null);
    try {
      if (editing) await onUpdate(editing._id, values);
      else await onCreate(values);
      toast.success(editing ? toasts.updated : toasts.created);
      setDrawerOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : `Couldn't save ${noun.toLowerCase()}`;
      toast.error(message);
      // Stays in the form too, after the toast has gone.
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: T) => {
    try {
      const result = await onDelete(row._id);
      if (onDeleted) onDeleted(result);
      else toast.success(toasts.removed);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Couldn't delete ${noun.toLowerCase()}`);
    }
  };

  return (
    <div>
      <CollectionTable
        columns={columns}
        rows={rows}
        searchKeys={searchKeys}
        searchText={searchText}
        filters={filters}
        searchPlaceholder={searchPlaceholder}
        onNew={() => openDrawer(null)}
        newLabel={`New ${noun}`}
        onEdit={openDrawer}
        onDelete={handleDelete}
        deleteText={deleteText}
        emptyLabel={emptyLabel}
        noun={pluralNoun ?? `${noun.toLowerCase()}s`}
        pageKey={pageKey}
        actions={actions}
        remote={remote}
      />

      {drawerOpen && (
        <RecordDrawer
          key={editing?._id ?? 'new'}
          title={`${editing ? 'Edit' : 'New'} ${noun}`}
          fields={fields}
          initialValues={formValues ? formValues(editing) : ((editing ?? {}) as Partial<FormValues>)}
          onSubmit={handleSubmit}
          onClose={() => setDrawerOpen(false)}
          isSaving={isSaving}
          error={saveError}
        />
      )}
    </div>
  );
}
