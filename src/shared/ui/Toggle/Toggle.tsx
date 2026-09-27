import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import styles from './Toggle.module.css';

type ToggleProps = Omit<ComponentProps<'button'>, 'onChange'> & {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
};

// On/off switch. With `disabled` it renders as a greyed, non-interactive
// placeholder (e.g. for a feature that isn't available on this plan).
export default function Toggle({ checked = false, onChange, disabled = false, className, ...rest }: ToggleProps) {
  if (disabled) {
    return (
      <span className={cx(styles.toggle, styles.disabled, className)} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onChange?.(!checked)}
      className={cx(styles.toggle, checked && styles.on, className)}
      aria-pressed={checked}
      {...rest}
    >
      <span className={styles.knob} />
    </button>
  );
}
