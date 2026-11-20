'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Drawer, { DrawerHeader, DrawerTitle, DrawerBody, DrawerFooter } from '@/shared/ui/Drawer';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import FormField from '@/shared/ui/FormField';
import ImageField from '@/shared/ui/ImageField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import Textarea from '@/shared/ui/Textarea';
import Toggle from '@/shared/ui/Toggle';
import styles from './RecordDrawer.module.css';
import LookupInput, { type LookupOption } from '@/shared/ui/LookupInput';

export type FieldValue = string | number | boolean;
export type FormValues = Record<string, FieldValue>;

export interface FieldSchema {
  key: string;
  label: string;
  /** A line of help under the field (what it's for, the format it wants). */
  hint?: string;
  /** 'checklist': several options, kept as ids joined by commas in the order they were ticked. */
  /** 'datetime-local': a date and time in the admin's own time zone ("2026-11-20T10:00"). */
  /** 'lookup': type to search, for picking one of thousands (a student) without loading them all. */
  type?: 'text' | 'email' | 'number' | 'date' | 'datetime-local' | 'textarea' | 'select' | 'toggle' | 'image' | 'checklist' | 'lookup';
  required?: boolean;
  /** For type 'select' and 'checklist'. */
  options?: { value: string; label: string }[];
  /** For type 'image': uploads the file and resolves to its URL. */
  upload?: (file: File) => Promise<string>;
  /** For 'image': the shape it's adjusted to (default a square photo, shown round). */
  crop?: { aspect: number; width: number };
  /** For 'lookup': the search, and the label of a value already picked. */
  lookup?: { search: (query: string) => Promise<LookupOption[]>; labelOf: (value: string) => Promise<string>; placeholder?: string; requiredMessage?: string };
}

interface FieldControlProps {
  field: FieldSchema;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
  /** The drawer's first text box gets the cursor when it opens. */
  autoFocus?: boolean;
}

function FieldControl({ field, value, onChange, autoFocus }: FieldControlProps) {
  switch (field.type) {
    case 'select':
      return (
        <Select value={String(value)} required={field.required} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled>
            Select…
          </option>
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      );
    case 'checklist': {
      const picked = String(value).split(',').filter(Boolean);
      const toggle = (id: string, on: boolean) => onChange((on ? [...picked, id] : picked.filter((p) => p !== id)).join(','));
      return (
        <div role="group" aria-label={field.label} className={styles.checklist}>
          {field.options?.map((opt) => (
            <label key={opt.value} className={styles.check}>
              <input type="checkbox" checked={picked.includes(opt.value)} onChange={(e) => toggle(opt.value, e.target.checked)} />
              <span>{opt.label}</span>
              {picked.includes(opt.value) && <span className={styles.order}>{picked.indexOf(opt.value) + 1}</span>}
            </label>
          ))}
        </div>
      );
    }
    case 'lookup':
      return (
        <LookupInput
          value={String(value ?? '')}
          onChange={onChange}
          search={field.lookup!.search}
          labelOf={field.lookup!.labelOf}
          placeholder={field.lookup!.placeholder}
          requiredMessage={field.lookup!.requiredMessage}
          required={field.required}
          autoFocus={autoFocus}
        />
      );
    case 'textarea':
      return <Textarea value={String(value)} required={field.required} onChange={(e) => onChange(e.target.value)} rows={4} autoFocus={autoFocus} />;
    case 'toggle':
      return <Toggle checked={Boolean(value)} onChange={onChange} />;
    case 'image':
      return (
        <ImageField
          value={String(value)}
          onChange={onChange}
          upload={field.upload!}
          shape={field.crop && field.crop.aspect !== 1 ? 'wide' : 'round'}
          crop={field.crop}
          required={field.required}
        />
      );
    default:
      return (
        <Input
          type={field.type || 'text'}
          value={String(value)}
          required={field.required}
          step={field.type === 'number' ? 'any' : undefined}
          autoFocus={autoFocus}
          // A cleared number box stays empty while typing (it used to snap back to 0); it's saved as 0 if left empty.
          onChange={(e) => onChange(field.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)}
        />
      );
  }
}

interface RecordDrawerProps {
  title: string;
  fields: FieldSchema[];
  initialValues?: Partial<FormValues>;
  onSubmit: (values: FormValues) => void;
  onClose: () => void;
  isSaving?: boolean;
  /** Why the last save failed, shown in the form (above Save) until the next try. */
  error?: string | null;
}

// Generic slide-over create/edit form driven by a `fields` schema.
// Callers should remount this (e.g. key={editingRecord?._id ?? 'new'}) when
// switching between records so its internal form state resets cleanly.
export default function RecordDrawer({ title, fields, initialValues = {}, onSubmit, onClose, isSaving = false, error }: RecordDrawerProps) {
  const [values, setValues] = useState<FormValues>(() => {
    const base: FormValues = {};
    fields.forEach((f) => {
      base[f.key] = initialValues[f.key] ?? (f.type === 'toggle' ? false : f.type === 'number' ? 0 : '');
    });
    return base;
  });

  const [startValues] = useState(values);
  const [confirmClose, setConfirmClose] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(startValues);

  const set = (key: string, val: FieldValue) => setValues((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numbers = fields.filter((f) => f.type === 'number' && values[f.key] === '');
    onSubmit(numbers.length ? { ...values, ...Object.fromEntries(numbers.map((f) => [f.key, 0])) } : values);
  };

  // Closing (✕, Cancel, the backdrop or Escape) asks first when something was typed.
  const requestClose = () => (dirty ? setConfirmClose(true) : onClose());

  // Ctrl/⌘+S or Ctrl/⌘+Enter saves from any field.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
      e.preventDefault();
      (e.currentTarget as HTMLFormElement).requestSubmit();
    }
  };

  return (
    <Drawer as="form" onSubmit={handleSubmit} onKeyDown={onKeyDown} onClose={requestClose} closeOnEscape={!confirmClose}>
      <DrawerHeader onClose={requestClose}>
        <DrawerTitle>{title}</DrawerTitle>
      </DrawerHeader>

      <DrawerBody className={styles.body}>
        {fields.map((f, i) => (
          <FormField
            key={f.key}
            hint={f.hint}
            label={
              f.required ? (
                <>
                  {f.label}
                  <span className={styles.required} aria-hidden="true">
                    {' '}
                    *
                  </span>
                </>
              ) : (
                f.label
              )
            }
          >
            <FieldControl field={f} value={values[f.key]} onChange={(val) => set(f.key, val)} autoFocus={i === 0} />
          </FormField>
        ))}
        {error && (
          <p className={styles.error} role="alert">
            {`Couldn't save: ${error}`}
          </p>
        )}
        {fields.some((f) => f.required) && (
          <p className={styles.legend}>
            <span className={styles.required}>*</span> Required
          </p>
        )}
      </DrawerBody>

      <DrawerFooter>
        <Button variant="ghost" onClick={requestClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving} title="Save (Ctrl+S)">
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
      </DrawerFooter>

      {confirmClose && (
        <ConfirmDialog
          title="Discard your changes?"
          message="What you typed in this form hasn't been saved."
          confirmLabel="Discard"
          onCancel={() => setConfirmClose(false)}
          onConfirm={onClose}
        />
      )}
    </Drawer>
  );
}
