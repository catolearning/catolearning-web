'use client';

import { useId, type ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { FieldIdContext } from './fieldId';
import styles from './FormField.module.css';

interface FormFieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

// Label + control + optional hint, stacked. Pass the control as children;
// Input, Select and Textarea pick up the label's id automatically.
export default function FormField({ label, hint, htmlFor, className, children }: FormFieldProps) {
  const generatedId = useId();
  const id = htmlFor ?? generatedId;
  return (
    <div className={cx(styles.field, className)}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}
      <FieldIdContext.Provider value={id}>{children}</FieldIdContext.Provider>
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
