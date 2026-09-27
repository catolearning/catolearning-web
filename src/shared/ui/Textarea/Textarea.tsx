import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import styles from './Textarea.module.css';

export type FieldSize = 'md' | 'sm';

type TextareaProps = Omit<ComponentProps<'textarea'>, 'size'> & {
  /** md (forms) | sm (dense toolbars/rows) */
  size?: FieldSize;
};

// <textarea> with the same field styling as Input.
export default function Textarea({ size = 'md', className, ...rest }: TextareaProps) {
  return <textarea className={cx(styles.control, styles[size], className)} {...rest} />;
}
