'use client';

import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import { useFieldAria, useFieldId } from '../FormField/fieldId';
import styles from './Toggle.module.css';

type ToggleProps = Omit<ComponentProps<'button'>, 'onChange'> & {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
};

// On/off switch, announced as a switch with its state. Inside a FormField it takes the
// field's id, so the label names it. With `disabled` it's greyed and can't be changed
// (e.g. a feature that isn't available on this plan), but still says whether it's on.
export default function Toggle({ checked = false, onChange, disabled = false, className, id, ...rest }: ToggleProps) {
  const aria = useFieldAria(rest);
  return (
    <button
      type="button"
      role="switch"
      id={useFieldId(id)}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cx(styles.toggle, checked && styles.on, disabled && styles.disabled, className)}
      {...rest}
      {...aria}
    >
      <span className={styles.knob} />
    </button>
  );
}
