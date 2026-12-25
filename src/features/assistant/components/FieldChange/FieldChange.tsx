import { lineDiff } from '@/features/assistant/lib/lineDiff';
import type { AssistantField } from '@/features/assistant/types';
import cx from '@/shared/lib/cx';
import styles from './FieldChange.module.css';

const MARKS = { same: ' ', added: '+', removed: '−' };
const SPOKEN = { same: '', added: 'Added: ', removed: 'Removed: ' };

// One field: its new value, or old → new. Long text shows only what changed, line by line.
export default function FieldChange({ field: { label, from, to } }: { field: AssistantField }) {
  const isLong = from !== null && (from.includes('\n') || to.includes('\n'));
  return (
    <div className={styles.row}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>
        {from === null ? (
          <span className={styles.text}>{to}</span>
        ) : isLong ? (
          <span className={styles.diff}>
            {lineDiff(from, to).map((line, i) => (
              <span key={i} className={cx(styles.line, styles[line.kind])}>
                <span aria-hidden>{MARKS[line.kind]} </span>
                <span className="sr-only">{SPOKEN[line.kind]}</span>
                {line.text}
              </span>
            ))}
          </span>
        ) : (
          <>
            <span className={styles.old}>
              <span className="sr-only">Was: </span>
              {from}
            </span>
            <span className={styles.new}>
              <span className="sr-only">Will be: </span>
              {to}
            </span>
          </>
        )}
      </dd>
    </div>
  );
}
