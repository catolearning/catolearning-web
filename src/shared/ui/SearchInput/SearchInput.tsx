'use client';

import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import { IconSearch, IconClose } from '../icons';
import Input, { type FieldSize } from '../Input';
import styles from './SearchInput.module.css';

type SearchInputProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  size?: FieldSize;
  /** Adds a trailing × button while there's a query. */
  clearable?: boolean;
};

// Input with a leading magnifier icon.
export default function SearchInput({ value, onChange, placeholder = 'Search...', size = 'md', clearable = false, className, ...rest }: SearchInputProps) {
  return (
    <div className={cx(styles.wrap, className)}>
      <IconSearch className={cx(styles.icon, styles[size])} />
      <Input
        size={size}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(styles.input, styles[size], clearable && styles.clearable)}
        {...rest}
      />
      {clearable && value && (
        <button type="button" onClick={() => onChange('')} className={styles.clear} aria-label="Clear search">
          <IconClose className={styles.clearIcon} />
        </button>
      )}
    </div>
  );
}
