'use client';

import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import { useFieldId } from '../FormField/fieldId';
import styles from './Select.module.css';

export type FieldSize = 'md' | 'sm';

type SelectProps = Omit<ComponentProps<'select'>, 'size'> & {
  /** md (forms) | sm (dense toolbars/rows) */
  size?: FieldSize;
};

// <select> with the same field styling as Input.
export default function Select({ size = 'md', className, id, ...rest }: SelectProps) {
  return <select id={useFieldId(id)} className={cx(styles.control, styles[size], className)} {...rest} />;
}
