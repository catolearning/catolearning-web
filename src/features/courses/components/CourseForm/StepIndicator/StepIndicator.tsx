import { Fragment } from 'react';
import cx from '@/shared/lib/cx';
import styles from './StepIndicator.module.css';

// Numbered wizard progress: "① Label — ② Label", current step highlighted.
export default function StepIndicator({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <div className={cx(styles.steps, className)}>
      {steps.map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <span className={styles.separator}>—</span>}
          <span className={cx(styles.step, current === i + 1 && styles.active)}>
            <span className={styles.number}>{i + 1}</span>
            {label}
          </span>
        </Fragment>
      ))}
    </div>
  );
}
