'use client';

import { useId, type ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { FieldIdContext, FieldStateContext } from './fieldId';
import styles from './FormField.module.css';

interface FormFieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  /** What's wrong with the value, shown under it in red; the control is marked invalid and described by it. */
  error?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

// Label + control + optional hint and error, stacked. Pass the control as children;
// Input, Select, Textarea and Toggle pick up the label's id, the hint and the error automatically.
export default function FormField({ label, hint, error, htmlFor, className, children }: FormFieldProps) {
  const generatedId = useId();
  const id = htmlFor ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cx(styles.field, className)}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}
      <FieldIdContext.Provider value={id}>
        <FieldStateContext.Provider value={{ describedBy, invalid: Boolean(error) }}>{children}</FieldStateContext.Provider>
      </FieldIdContext.Provider>
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
