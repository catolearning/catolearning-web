import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import styles from './FormField.module.css';

interface FormFieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

// Label + control + optional hint, stacked. Pass the control as children.
export default function FormField({ label, hint, htmlFor, className, children }: FormFieldProps) {
  return (
    <div className={cx(styles.field, className)}>
      {label && (
        <label htmlFor={htmlFor} className={styles.label}>
          {label}
        </label>
      )}
      {children}
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
