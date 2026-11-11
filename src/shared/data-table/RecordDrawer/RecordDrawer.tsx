'use client';

import { useState, type FormEvent } from 'react';
import Drawer, { DrawerHeader, DrawerTitle, DrawerBody, DrawerFooter } from '@/shared/ui/Drawer';
import Button from '@/shared/ui/Button';
import FormField from '@/shared/ui/FormField';
import ImageField from '@/shared/ui/ImageField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import Textarea from '@/shared/ui/Textarea';
import Toggle from '@/shared/ui/Toggle';
import styles from './RecordDrawer.module.css';

export type FieldValue = string | number | boolean;
export type FormValues = Record<string, FieldValue>;

export interface FieldSchema {
  key: string;
  label: string;
  /** 'checklist': several options, kept as ids joined by commas in the order they were ticked. */
  type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'select' | 'toggle' | 'image' | 'checklist';
  required?: boolean;
  /** For type 'select' and 'checklist'. */
  options?: { value: string; label: string }[];
  /** For type 'image': uploads the file and resolves to its URL. */
  upload?: (file: File) => Promise<string>;
}

interface FieldControlProps {
  field: FieldSchema;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
}

function FieldControl({ field, value, onChange }: FieldControlProps) {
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
    case 'textarea':
      return <Textarea value={String(value)} required={field.required} onChange={(e) => onChange(e.target.value)} rows={4} />;
    case 'toggle':
      return <Toggle checked={Boolean(value)} onChange={onChange} />;
    case 'image':
      return <ImageField value={String(value)} onChange={onChange} upload={field.upload!} shape="round" required={field.required} />;
    default:
      return (
        <Input
          type={field.type || 'text'}
          value={String(value)}
          required={field.required}
          step={field.type === 'number' ? 'any' : undefined}
          onChange={(e) => onChange(field.type === 'number' ? Number(e.target.value) : e.target.value)}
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
}

// Generic slide-over create/edit form driven by a `fields` schema.
// Callers should remount this (e.g. key={editingRecord?._id ?? 'new'}) when
// switching between records so its internal form state resets cleanly.
export default function RecordDrawer({ title, fields, initialValues = {}, onSubmit, onClose, isSaving = false }: RecordDrawerProps) {
  const [values, setValues] = useState<FormValues>(() => {
    const base: FormValues = {};
    fields.forEach((f) => {
      base[f.key] = initialValues[f.key] ?? (f.type === 'toggle' ? false : f.type === 'number' ? 0 : '');
    });
    return base;
  });

  const set = (key: string, val: FieldValue) => setValues((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(values);
  };

  return (
    <Drawer as="form" onSubmit={handleSubmit} onClose={onClose}>
      <DrawerHeader onClose={onClose}>
        <DrawerTitle>{title}</DrawerTitle>
      </DrawerHeader>

      <DrawerBody className={styles.body}>
        {fields.map((f) => (
          <FormField key={f.key} label={f.label}>
            <FieldControl field={f} value={values[f.key]} onChange={(val) => set(f.key, val)} />
          </FormField>
        ))}
      </DrawerBody>

      <DrawerFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
      </DrawerFooter>
    </Drawer>
  );
}
