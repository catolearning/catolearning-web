'use client';

import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import { useFieldAria, useFieldId } from '../FormField/fieldId';
import styles from './Input.module.css';

export type FieldSize = 'md' | 'sm';

type InputProps = Omit<ComponentProps<'input'>, 'size'> & {
  /** md (forms) | sm (dense toolbars/rows) */
  size?: FieldSize;
};

// Text-like <input> with the app's standard field styling.
export default function Input({ size = 'md', className, id, ...rest }: InputProps) {
  const aria = useFieldAria(rest);
  return <input id={useFieldId(id)} className={cx(styles.control, styles[size], className)} {...rest} {...aria} />;
}
